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

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname.startsWith(AUTH_PROXY_PREFIX)) return proxyAuth(request, env, url);

        if (url.pathname === "/api/account/delete" && request.method === "POST") return deleteAccount(request, env);

        if (url.pathname === "/api/account/revoke" && request.method === "POST") return revokeApps(request, env);

        if (url.pathname === "/api/account/picture" && request.method === "PUT") return savePicture(request, env);

        if (url.pathname.startsWith(PICTURE_PATH) && request.method === "GET") return servePicture(url, env);

        if (url.pathname === "/sign-in" && request.method === "GET") {
            const next = await continueSignIn(request, env, url);
            if (next) return next;
        }

        if (
            ((ACCOUNT_PATHS as readonly string[]).includes(url.pathname) || url.pathname === "/allow") &&
            request.method === "GET" &&
            neonCookies(request).length === 0 &&
            !url.searchParams.has("neon_auth_session_verifier")
        ) {
            const location = url.pathname === "/allow" ? `/sign-in${url.search}` : "/sign-in";
            return new Response(null, { status: 302, headers: { location, ...NO_STORE } });
        }

        return env.ASSETS.fetch(request);
    },
} satisfies ExportedHandler<Env>;
