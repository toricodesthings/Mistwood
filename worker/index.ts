import { AUTH_PROXY_PREFIX, continueSignIn, proxyAuth } from "./auth-proxy";
import { deleteAccount } from "./delete";
import { revokeApps } from "./revoke";
import type { Env } from "./env";

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname.startsWith(AUTH_PROXY_PREFIX)) return proxyAuth(request, env, url);

        if (url.pathname === "/api/account/delete" && request.method === "POST") return deleteAccount(request, env);

        if (url.pathname === "/api/account/revoke" && request.method === "POST") return revokeApps(request, env);

        if (url.pathname === "/sign-in" && request.method === "GET") {
            const next = await continueSignIn(request, env, url);
            if (next) return next;
        }

        return env.ASSETS.fetch(request);
    },
} satisfies ExportedHandler<Env>;
