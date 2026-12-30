import { AUTH_PROXY_PREFIX, NO_STORE, continueSignIn, neonCookies, proxyAuth } from "./auth-proxy";
import { deleteAccount } from "./delete";
import { PICTURE_PATH, savePicture, servePicture } from "./picture";
import { RETURN_PATH, returnToApp } from "./return";
import { revokeApps } from "./revoke";
import { inTransit } from "../src/consent";
import type { Env } from "./env";

export const ACCOUNT_PATHS = [
    "/",
    "/ways",
    "/devices",
    "/apps",
    "/settings",
    "/about",
    "/help",
    "/about/terms",
    "/about/privacy",
    "/more",
    "/delete",
] as const;

function shouldRedirectToSignIn(request: Request, url: URL): boolean {
    if (request.method !== "GET") return false;
    const isProtected = (ACCOUNT_PATHS as readonly string[]).includes(url.pathname) || url.pathname === "/allow";
    return isProtected && neonCookies(request).length === 0 && !url.searchParams.has("neon_auth_session_verifier");
}

const ACCOUNT_API = new Map<string, { method: string; handle: (request: Request, env: Env) => Promise<Response> }>([
    ["/api/account/delete", { method: "POST", handle: deleteAccount }],
    ["/api/account/revoke", { method: "POST", handle: revokeApps }],
    ["/api/account/picture", { method: "PUT", handle: savePicture }],
]);

function dispatchApi(request: Request, env: Env, url: URL): Response | Promise<Response> | undefined {
    const { pathname } = url;
    const { method } = request;
    if (pathname.startsWith(AUTH_PROXY_PREFIX)) return proxyAuth(request, env, url);
    const exact = ACCOUNT_API.get(pathname);
    if (exact && method === exact.method) return exact.handle(request, env);
    if (method === "GET" && pathname.startsWith(PICTURE_PATH)) return servePicture(request, env, url);
    if (method === "GET" && pathname.startsWith(RETURN_PATH)) return returnToApp(url);
    return undefined;
}

// The handover page never shows the wood or any text, so it ships neither the scene, the font preloads nor the account area.
async function withoutWood(page: Response): Promise<Response> {
    if (!page.ok) return page;
    const html = await page.text();
    const start = html.indexOf('<div class="wood');
    const end = html.indexOf("</body>");
    const body = (start >= 0 && end > start ? html.slice(0, start) + html.slice(end) : html).replace(
        /<link\b[^>]*\b(?:as="font"|fetchpriority="low")[^>]*>/g,
        "",
    );
    const headers = new Headers(page.headers);
    headers.delete("content-length");
    headers.delete("etag");
    return new Response(body, { status: page.status, headers });
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        const api = dispatchApi(request, env, url);
        if (api) return api;

        if (url.pathname === "/sign-in" && request.method === "GET") {
            const next = await continueSignIn(request, env, url);
            if (next) return next;
            if (inTransit(url.searchParams)) return withoutWood(await env.ASSETS.fetch(request));
        }

        if (shouldRedirectToSignIn(request, url)) {
            const location = url.pathname === "/allow" ? `/sign-in${url.search}` : "/sign-in";
            return new Response(null, { status: 302, headers: { location, ...NO_STORE } });
        }

        return env.ASSETS.fetch(request);
    },
} satisfies ExportedHandler<Env>;
