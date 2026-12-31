// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../../worker/index";
import { COOKIE, NEON, get, json, makeEnv, routeFetch, sent, setCookies } from "../../support/worker";

const query = "response_type=code&client_id=c1&state=a%20b&scope=openid+email&sig=s1";

afterEach(() => vi.unstubAllGlobals());

describe("Worker end-to-end routing", () => {
    it("proxies /api/auth/* with only Neon cookies and rewrites Set-Cookie", async () => {
        const mock = routeFetch({
            [NEON]: () => {
                const headers = setCookies(
                    "__Secure-neon-auth.session_token=new; Domain=neon.tech; Secure; SameSite=Lax; Path=/",
                );
                headers.set("set-auth-jwt", "jwt-token");
                return new Response("{}", { headers });
            },
        });
        const res = await worker.fetch(get("/api/auth/get-session", { cookie: `${COOKIE}; tracking=1` }), makeEnv());
        expect(sent(mock).url).toBe(`${NEON}/get-session`);
        expect(sent(mock).headers.get("cookie")).toBe(COOKIE);
        expect(res.headers.get("set-auth-jwt")).toBeNull();
        expect(res.headers.get("set-cookie")).toContain("SameSite=Lax");
    });

    it("continues /sign-in at the edge for signed-in visitors and verifier exchanges without serving assets", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                json(
                    { session: { id: "s1" }, user: { id: "u1" } },
                    200,
                    setCookies("__Secure-neon-auth.session_token=fresh; Path=/; SameSite=None"),
                ),
            [`${NEON}/oauth2/continue`]: () => json({ url: "http://127.0.0.1:61900/callback?code=x" }),
        });
        const e = makeEnv();
        const res = await worker.fetch(
            get(`/sign-in?${query}&neon_auth_session_verifier=v1`, {
                cookie: "__Secure-neon-auth.session_challenge=chal",
            }),
            e,
        );
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("http://127.0.0.1:61900/callback?code=x");
        expect(mock).toHaveBeenCalledTimes(2);
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });
});
