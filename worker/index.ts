import { AUTH_PROXY_PREFIX, NO_STORE, continueSignIn, neonCookies, proxyAuth } from "./auth-proxy";
import { deleteAccount } from "./delete";
import { PICTURE_PATH, savePicture, servePicture } from "./picture";
import { revokeApps } from "./revoke";
import type { Env } from "./env";

export const ACCOUNT_PATHS = [
    "/",
    "/ways",
    "/devices",
    "/apps",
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

function dispatchApi(request: Request, env: Env, url: URL): Promise<Response> | undefined {
    const { pathname } = url;
    const { method } = request;
    if (pathname.startsWith(AUTH_PROXY_PREFIX)) return proxyAuth(request, env, url);
    if (pathname === "/api/account/delete" && method === "POST") return deleteAccount(request, env);
    if (pathname === "/api/account/revoke" && method === "POST") return revokeApps(request, env);
    if (pathname === "/api/account/picture" && method === "PUT") return savePicture(request, env);
    if (pathname.startsWith(PICTURE_PATH) && method === "GET") return servePicture(url, env);
    return undefined;
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        const api = dispatchApi(request, env, url);
        if (api) return api;

        if (url.pathname === "/sign-in" && request.method === "GET") {
            const next = await continueSignIn(request, env, url);
            if (next) return next;
        }

        if (shouldRedirectToSignIn(request, url)) {
            const location = url.pathname === "/allow" ? `/sign-in${url.search}` : "/sign-in";
            return new Response(null, { status: 302, headers: { location, ...NO_STORE } });
        }

        return env.ASSETS.fetch(request);
    },
} satisfies ExportedHandler<Env>;
