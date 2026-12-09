// Adapted from Cadence apps/frontend/worker.ts (proxy, cookies, limits).
import type { Env } from "./env";

export const AUTH_PROXY_PREFIX = "/api/auth/";
export const NO_STORE = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
const NEON_COOKIE_PREFIX = "__Secure-neon-auth.";
const MAX_BODY_BYTES = 16_384;
const REQUEST_HEADERS = ["authorization", "content-type", "referer", "user-agent"];
const RESPONSE_HEADERS = ["content-type", "location", "x-neon-ret-request-id"];

export function neonCookies(request: Request): string[] {
    return (request.headers.get("cookie") ?? "")
        .split(";")
        .map((part) => part.trim())
        .filter((part) => part.startsWith(NEON_COOKIE_PREFIX));
}

function firstPartyCookie(setCookie: string): string {
    const parts = setCookie
        .split(";")
        .map((part) => part.trim())
        .filter((part) => !/^(partitioned|domain=|samesite=|secure$)/i.test(part));
    return [...parts, "Secure", "SameSite=Lax"].join("; ");
}

export async function fetchNeonAuth(
    env: Env,
    request: Request,
    path: string,
    search: string,
    origin: string,
    body?: ArrayBuffer,
): Promise<Response> {
    const headers = new Headers();
    for (const name of REQUEST_HEADERS) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
    }
    headers.set("origin", origin);
    headers.set("x-neon-auth-middleware", "true");
    const cookies = neonCookies(request);
    if (cookies.length > 0) headers.set("cookie", cookies.join("; "));

    const upstream = new URL(`${env.NEON_AUTH_BASE_URL.replace(/\/$/, "")}/${path}`);
    upstream.search = search;
    const hasBody = request.method !== "GET" && request.method !== "HEAD";

    return fetch(upstream, {
        method: request.method,
        headers,
        body: hasBody ? (body ?? (await request.arrayBuffer())) : undefined,
        redirect: "manual",
    });
}

export async function sessionUser(
    request: Request,
    env: Env,
    origin: string,
): Promise<{ user?: { id?: string; email?: string }; status: number | "network_error" }> {
    if (neonCookies(request).length === 0 && !request.headers.get("authorization")) return { status: 401 };
    const lookup = new Request(request.url, { method: "GET", headers: request.headers });
    const session = await fetchNeonAuth(env, lookup, "get-session", "", origin).catch(() => undefined);
    if (!session) return { status: "network_error" };
    const user = session.ok
        ? ((await session.json().catch(() => null)) as { user?: { id?: string; email?: string } } | null)?.user
        : undefined;
    return { user, status: session.status };
}

function appendCookies(target: Headers, upstream: Response) {
    for (const setCookie of upstream.headers.getSetCookie()) {
        target.append("set-cookie", firstPartyCookie(setCookie));
    }
}

const SENSITIVE_PATHS = ["sign-in/", "email-otp/"];
const MAIL_PATHS = ["email-otp/send-verification-otp"];

export function tooManyTries(): Response {
    return Response.json(
        { code: "RATE_LIMITED", message: "Too many tries. Wait a minute and try again." },
        { status: 429, headers: { "retry-after": "60", ...NO_STORE } },
    );
}

async function sha256Hex(text: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function emailOf(body: ArrayBuffer): string | undefined {
    try {
        const email = (JSON.parse(new TextDecoder().decode(body)) as { email?: unknown }).email;
        return typeof email === "string" && email.trim() ? email.trim().toLowerCase() : undefined;
    } catch {
        return undefined;
    }
}

async function withinIpLimits(env: Env, request: Request, path: string): Promise<boolean> {
    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    const checks = [env.AUTH_LIMITER?.limit({ key: ip })];
    if (request.method === "POST" && SENSITIVE_PATHS.some((prefix) => path.startsWith(prefix))) {
        checks.push(env.AUTH_SENSITIVE_LIMITER?.limit({ key: ip }));
    }
    return (await Promise.all(checks)).every((result) => !result || result.success);
}

async function readBoundedBody(request: Request): Promise<ArrayBuffer | undefined> {
    const declared = Number(request.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return undefined;
    const body = await request.arrayBuffer();
    return body.byteLength <= MAX_BODY_BYTES ? body : undefined;
}

export async function proxyAuth(request: Request, env: Env, url: URL): Promise<Response> {
    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    if (hasBody && request.headers.get("origin") !== url.origin) {
        return new Response(null, { status: 403, headers: NO_STORE });
    }
    const path = url.pathname.slice(AUTH_PROXY_PREFIX.length);
    if (!(await withinIpLimits(env, request, path))) return tooManyTries();

    if (
        !hasBody &&
        path === "get-session" &&
        neonCookies(request).length === 0 &&
        !request.headers.get("authorization") &&
        !url.searchParams.has("neon_auth_session_verifier")
    ) {
        return Response.json(null, { headers: NO_STORE });
    }

    let body: ArrayBuffer | undefined;
    if (hasBody) {
        body = await readBoundedBody(request);
        if (!body) return new Response(null, { status: 413, headers: NO_STORE });
        if (request.method === "POST" && MAIL_PATHS.some((prefix) => path.startsWith(prefix))) {
            const email = emailOf(body);
            const limit = email ? await env.AUTH_EMAIL_LIMITER?.limit({ key: await sha256Hex(email) }) : undefined;
            if (limit && !limit.success) return tooManyTries();
        }
    }

    const upstream = await fetchNeonAuth(env, request, path, url.search, url.origin, body);
    const headers = new Headers(NO_STORE);
    for (const name of RESPONSE_HEADERS) {
        const value = upstream.headers.get(name);
        if (value) headers.set(name, value);
    }
    appendCookies(headers, upstream);
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
}

// A returning person is sent straight back to the app: one upstream call, no page.
// Any other outcome returns undefined and the page handles it.
export async function continueSignIn(request: Request, env: Env, url: URL): Promise<Response | undefined> {
    const query = url.search.slice(1);
    if (
        !query ||
        !url.searchParams.has("sig") ||
        /\b(login|create)\b/.test(url.searchParams.get("prompt") ?? "") ||
        neonCookies(request).length === 0
    ) {
        return undefined;
    }
    const limit = await env.AUTH_LIMITER?.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
    if (limit && !limit.success) return undefined;

    const call = new Request(request.url, {
        method: "POST",
        headers: { cookie: request.headers.get("cookie") ?? "", "content-type": "application/json" },
    });
    const upstream = await fetchNeonAuth(
        env,
        call,
        "oauth2/continue",
        "",
        url.origin,
        new TextEncoder().encode(JSON.stringify({ selected: true, oauth_query: query })).buffer as ArrayBuffer,
    ).catch(() => undefined);
    if (!upstream?.ok) return undefined;
    const target = ((await upstream.json().catch(() => null)) as { url?: unknown } | null)?.url;
    if (typeof target !== "string") return undefined;
    const headers = new Headers({ location: target, ...NO_STORE });
    appendCookies(headers, upstream);
    return new Response(null, { status: 302, headers });
}
