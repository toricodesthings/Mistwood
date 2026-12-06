import { AUTH_PROXY_PREFIX, callback, continueSignIn, proxyAuth } from "./auth-proxy";
import { deleteAccount } from "./delete";
import type { Env } from "./env";

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname.startsWith(AUTH_PROXY_PREFIX)) return proxyAuth(request, env, url);

        if (url.pathname === "/api/account/delete" && request.method === "POST") return deleteAccount(request, env);

        const verified = callback(request, env, url);
        if (verified) return verified;

        if (url.pathname === "/sign-in" && request.method === "GET") {
            const next = await continueSignIn(request, env, url);
            if (next) return next;
        }

        return env.ASSETS.fetch(request);
    },
} satisfies ExportedHandler<Env>;
