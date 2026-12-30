// Adapted from Cadence apps/frontend/worker.ts (proxy, cookies, limits).
import { canContinue } from "../src/consent";
import type { Env } from "./env";
import {
    NO_STORE,
    PICTURE_PATH,
    clientIp,
    parseJson,
    readBoundedBody,
    reply,
    sameOrigin,
    tooManyTries,
} from "./lib/http";

export { NO_STORE, tooManyTries };
export const AUTH_PROXY_PREFIX = "/api/auth/";
const NEON_COOKIE_PREFIX = "__Secure-neon-auth.";
const SESSION_TOKEN_COOKIE = `${NEON_COOKIE_PREFIX}session_token=`;
const VERIFIER_PARAM = "neon_auth_session_verifier";
const MAX_BODY_BYTES = 16_384;
const REQUEST_HEADERS = ["authorization", "content-type", "referer", "user-agent"];
const RESPONSE_HEADERS = ["content-type", "location", "x-neon-ret-request-id"];
const SENSITIVE_PATHS = ["sign-in/", "email-otp/"];
const MAIL_PATHS = ["email-otp/send-verification-otp"];
// Exactly what src/auth.ts calls; everything else the issuer offers stays behind this door.
const FORWARDED_PATHS = new Set([
    "get-session",
    "sign-in/social",
    "sign-in/email-otp",
    "email-otp/send-verification-otp",
    "oauth2/continue",
    "oauth2/consent",
    "oauth2/get-consents",
    "oauth2/delete-consent",
    "list-sessions",
    "revoke-session",
    "sign-out",
    "list-accounts",
    "link-social",
    "unlink-account",
    "update-user",
]);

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

export function fetchNeonAuth(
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

    const base = new URL(env.NEON_AUTH_BASE_URL);
    const normalizedBase = base.href.endsWith("/") ? base : new URL(`${base.href}/`);
    const upstream = new URL(path.replace(/^\/+/, ""), normalizedBase);
    upstream.search = search;
    const allowedOrigins = new Set([base.origin]);
    if (allowedOrigins.has(upstream.origin) && upstream.pathname.startsWith(base.pathname)) {
        return fetch(upstream, { method: request.method, headers, body, redirect: "manual" });
    }
    return Promise.resolve(reply(400));
}

interface Session {
    user?: { id?: string; email?: string };
    session?: { id?: string };
}

interface SessionResult extends Session {
    response?: Response;
    status: number | "network_error";
}

async function fetchSession(env: Env, request: Request, search: string, origin: string): Promise<SessionResult> {
    const response = await fetchNeonAuth(env, request, "get-session", search, origin).catch(() => undefined);
    if (!response) return { status: "network_error" };
    const data = response.ok ? ((await response.json().catch(() => undefined)) as Session | null | undefined) : null;
    // An unreadable answer is a failed lookup, not "no session".
    const status = data === undefined ? "network_error" : response.status;
    return { response, user: data?.user, session: data?.session, status };
}

export async function sessionUser(
    request: Request,
    env: Env,
    origin: string,
): Promise<Omit<SessionResult, "response">> {
    if (neonCookies(request).length === 0 && !request.headers.get("authorization")) return { status: 401 };
    const lookup = new Request(request.url, { method: "GET", headers: request.headers });
    const { user, session, status } = await fetchSession(env, lookup, "", origin);
    return { user, session, status };
}

function appendCookies(target: Headers, upstream: Response) {
    for (const setCookie of upstream.headers.getSetCookie()) {
        target.append("set-cookie", firstPartyCookie(setCookie));
    }
}

async function sha256Hex(text: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function emailOf(body: ArrayBuffer): string | undefined {
    const email = parseJson(body)?.email;
    return typeof email === "string" && email.trim() ? email.trim().toLowerCase() : undefined;
}

// Every connected app loads `image` from wherever it points, so only Mistwood's own picture may be set.
function setsForeignImage(body: ArrayBuffer, origin: string): boolean {
    const data = parseJson(body);
    if (!data) return true;
    const { image } = data;
    return image !== undefined && !(typeof image === "string" && image.startsWith(`${origin}${PICTURE_PATH}`));
}

// dev alone also takes a password, for end-to-end tests.
const isForwarded = (env: Env, path: string) =>
    FORWARDED_PATHS.has(path) || (env.DEV_MODE === "on" && path === "sign-in/email");

async function withinIpLimits(env: Env, request: Request, path: string): Promise<boolean> {
    const ip = clientIp(request);
    const checks: Promise<{ success: boolean }>[] = [];
    if (env.AUTH_LIMITER) checks.push(env.AUTH_LIMITER.limit({ key: ip }));
    if (request.method === "POST" && SENSITIVE_PATHS.some((prefix) => path.startsWith(prefix))) {
        if (env.AUTH_SENSITIVE_LIMITER) checks.push(env.AUTH_SENSITIVE_LIMITER.limit({ key: ip }));
    }
    return (await Promise.all(checks)).every((result) => result.success);
}

function isColdSessionCheck(request: Request, path: string, url: URL): boolean {
    return (
        path === "get-session" &&
        neonCookies(request).length === 0 &&
        !request.headers.get("authorization") &&
        !url.searchParams.has(VERIFIER_PARAM)
    );
}

async function readAndLimitBody(
    request: Request,
    env: Env,
    path: string,
    origin: string,
): Promise<{ body?: ArrayBuffer } | Response> {
    const body = await readBoundedBody(request, MAX_BODY_BYTES);
    if (!body) return reply(413);
    // JSON only, on every path: the issuer must read the body the way this check did.
    if (request.headers.get("content-type") !== "application/json") return reply(415);
    if (setsForeignImage(body, origin)) return reply(400);
    if (request.method === "POST" && MAIL_PATHS.some((prefix) => path.startsWith(prefix))) {
        const email = emailOf(body);
        const limit = email ? await env.AUTH_EMAIL_LIMITER?.limit({ key: await sha256Hex(email) }) : undefined;
        if (limit && !limit.success) return tooManyTries();
    }
    return { body };
}

function forwardResponse(upstream: Response): Response {
    const headers = new Headers(NO_STORE);
    for (const name of RESPONSE_HEADERS) {
        const value = upstream.headers.get(name);
        if (value) headers.set(name, value);
    }
    appendCookies(headers, upstream);
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
}

async function refusePath(request: Request, env: Env, path: string): Promise<Response | undefined> {
    if (!(await withinIpLimits(env, request, path))) return tooManyTries();
    return isForwarded(env, path) ? undefined : reply(404);
}

export async function proxyAuth(request: Request, env: Env, url: URL): Promise<Response> {
    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    if (hasBody && !sameOrigin(request, url.origin)) return reply(403);

    const path = url.pathname.slice(AUTH_PROXY_PREFIX.length);
    const refused = await refusePath(request, env, path);
    if (refused) return refused;
    if (!hasBody && isColdSessionCheck(request, path, url)) return Response.json(null, { headers: NO_STORE });

    const read = hasBody ? await readAndLimitBody(request, env, path, url.origin) : { body: undefined };
    if (read instanceof Response) return read;

    const upstream = await fetchNeonAuth(env, request, path, url.search, url.origin, read.body).catch(() => undefined);
    return upstream ? forwardResponse(upstream) : reply(502);
}

function hasSessionToken(request: Request): boolean {
    return neonCookies(request).some((cookie) => cookie.startsWith(SESSION_TOKEN_COOKIE));
}

// Preserves the remaining signed OAuth query byte-for-byte (URLSearchParams.toString would re-encode it).
function stripQueryParam(search: string, name: string): string {
    const raw = search.startsWith("?") ? search.slice(1) : search;
    return raw
        .split("&")
        .filter((part) => {
            if (!part) return false;
            const eq = part.indexOf("=");
            const key = eq === -1 ? part : part.slice(0, eq);
            try {
                return decodeURIComponent(key) !== name;
            } catch {
                return key !== name;
            }
        })
        .join("&");
}

function applySetCookie(cookies: Map<string, string>, header: string) {
    const [pair = "", ...attrs] = header.split(";").map((part) => part.trim());
    const eq = pair.indexOf("=");
    if (eq <= 0) return;
    const name = pair.slice(0, eq);
    if (!name.startsWith(NEON_COOKIE_PREFIX)) return;
    const cleared = !pair.slice(eq + 1) || attrs.some((attr) => /^max-age=(?:0|-\d+)$/i.test(attr));
    if (cleared) cookies.delete(name);
    else cookies.set(name, pair);
}

function mergeNeonCookies(existing: string[], setCookies: string[]): string[] {
    const cookies = new Map<string, string>();
    for (const pair of existing) {
        const eq = pair.indexOf("=");
        if (eq > 0) cookies.set(pair.slice(0, eq), pair);
    }
    for (const header of setCookies) applySetCookie(cookies, header);
    return [...cookies.values()];
}

async function continueOAuth(
    env: Env,
    url: URL,
    cookieHeader: string,
    query: string,
): Promise<{ target: string; upstream: Response } | undefined> {
    const call = new Request(url, {
        method: "POST",
        headers: { cookie: cookieHeader, "content-type": "application/json" },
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
    return typeof target === "string" ? { target, upstream } : undefined;
}

function redirect302(location: string, ...sources: Response[]): Response {
    const headers = new Headers(NO_STORE);
    for (const source of sources) appendCookies(headers, source);
    headers.set("location", location);
    return new Response(null, { status: 302, headers });
}

async function exchangeVerifier(request: Request, env: Env, url: URL, verifier: string): Promise<Response | undefined> {
    const { response, user } = await fetchSession(
        env,
        request,
        `?${VERIFIER_PARAM}=${encodeURIComponent(verifier)}`,
        url.origin,
    );
    if (!response || !user) return undefined;
    if (!url.searchParams.has("sig")) return redirect302("/?arrive", response);

    const merged = mergeNeonCookies(neonCookies(request), response.headers.getSetCookie());
    const next = await continueOAuth(env, url, merged.join("; "), stripQueryParam(url.search, VERIFIER_PARAM));
    return next ? redirect302(next.target, response, next.upstream) : redirect302("/", response);
}

async function redirectActiveSession(request: Request, env: Env, url: URL): Promise<Response | undefined> {
    const { response, user } = await fetchSession(env, request, "", url.origin);
    return response && user ? redirect302("/", response) : undefined;
}

function shouldAttemptEdgeSignIn(request: Request, url: URL, verifier: string | null, oauthReady: boolean): boolean {
    if (verifier) return true;
    return hasSessionToken(request) && (!url.searchParams.has("sig") || oauthReady);
}

// Finishes social OAuth callbacks and already-signed-in visits at the edge so /sign-in never flashes.
// Any other outcome returns undefined and the page handles it.
export async function continueSignIn(request: Request, env: Env, url: URL): Promise<Response | undefined> {
    const verifier = url.searchParams.get(VERIFIER_PARAM);
    const oauthReady = canContinue(url.searchParams);
    if (!shouldAttemptEdgeSignIn(request, url, verifier, oauthReady)) return undefined;

    const limit = await env.AUTH_LIMITER?.limit({ key: clientIp(request) });
    if (limit && !limit.success) return undefined;

    if (verifier) return exchangeVerifier(request, env, url, verifier);
    if (oauthReady) {
        const next = await continueOAuth(env, url, request.headers.get("cookie") ?? "", url.search.slice(1));
        return next ? redirect302(next.target, next.upstream) : undefined;
    }
    return redirectActiveSession(request, env, url);
}
