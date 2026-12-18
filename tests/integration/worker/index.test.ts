// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../../worker/index";
import {
    COOKIE,
    NEON,
    ORIGIN,
    get,
    json,
    limiter,
    makeEnv,
    post,
    routeFetch,
    sent,
    setCookies,
} from "../../support/worker";

const env = (over: Record<string, unknown> = {}) =>
    makeEnv({
        AUTH_LIMITER: limiter(300),
        AUTH_SENSITIVE_LIMITER: limiter(2),
        AUTH_EMAIL_LIMITER: limiter(3),
        ...over,
    });

afterEach(() => vi.unstubAllGlobals());

describe("auth proxy", () => {
    it("forwards only Neon cookies, strips bearer token headers, and returns first-party Set-Cookie", async () => {
        const mock = routeFetch({
            [NEON]: () => {
                const headers = setCookies(
                    "__Secure-neon-auth.session_token=new; Domain=neon.tech; Secure; SameSite=Lax; Path=/",
                );
                headers.set("set-auth-jwt", "jwt-token");
                headers.set("set-auth-token", "raw-token");
                return new Response("{}", { headers });
            },
        });
        const res = await worker.fetch(get("/api/auth/get-session", { cookie: `${COOKIE}; tracking=1` }), env());
        const { url, headers } = sent(mock);
        expect(url).toBe(`${NEON}/get-session`);
        expect(headers.get("cookie")).toBe(COOKIE);
        expect(res.headers.get("set-auth-jwt")).toBeNull();
        expect(res.headers.get("set-auth-token")).toBeNull();
        expect(res.headers.get("set-cookie")).not.toMatch(/domain=/i);
        expect(res.headers.get("set-cookie")).toContain("SameSite=Lax");
    });

    it("short-circuits unauthenticated get-session at the edge unless exchanging a session verifier", async () => {
        const mock = routeFetch({ [NEON]: () => json({ session: { id: "s1" }, user: { id: "u1" } }) });
        const e = env();
        const cold = await worker.fetch(get("/api/auth/get-session"), e);
        expect(cold.status).toBe(200);
        expect(cold.headers.get("cache-control")).toBe("no-store");
        expect(await cold.json()).toBeNull();
        expect(mock).not.toHaveBeenCalled();

        expect((await worker.fetch(get("/api/auth/get-session?neon_auth_session_verifier=v1"), e)).status).toBe(200);
        expect(mock).toHaveBeenCalledTimes(1);
    });

    it.each(["oauth2/continue", "oauth2/consent"])("forwards %s with cookies", async (path) => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        await worker.fetch(post(`/api/auth/${path}`, {}), env());
        const { url, headers } = sent(mock);
        expect(url).toBe(`${NEON}/${path}`);
        expect(headers.get("cookie")).toBe(COOKIE);
    });

    it("rejects missing or cross-site Origin on POST with 403 without reaching Neon", async () => {
        const mock = routeFetch({});
        const e = env();
        expect(
            (await worker.fetch(new Request(`${ORIGIN}/api/auth/sign-out`, { method: "POST", body: "{}" }), e)).status,
        ).toBe(403);
        expect((await worker.fetch(post("/api/auth/sign-out", {}, { origin: "https://evil.example" }), e)).status).toBe(
            403,
        );
        expect(mock).not.toHaveBeenCalled();
    });

    it("rejects oversized POST bodies with 413 without reaching Neon", async () => {
        const mock = routeFetch({});
        expect((await worker.fetch(post("/api/auth/update-user", "x".repeat(20_000)), env())).status).toBe(413);
        expect(mock).not.toHaveBeenCalled();
    });

    it("answers 429 on the third sensitive POST without reaching Neon", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        const e = env();
        const send = () =>
            worker.fetch(
                post("/api/auth/email-otp/check-verification-otp", {}, { "cf-connecting-ip": "203.0.113.9" }),
                e,
            );
        expect((await send()).status).toBe(200);
        expect((await send()).status).toBe(200);
        expect((await send()).status).toBe(429);
        expect(mock).toHaveBeenCalledTimes(2);
    });
});

describe("/sign-in fast path", () => {
    const query = "response_type=code&client_id=c1&state=a%20b&scope=openid+email&sig=s1";
    const signIn = (search: string, cookie?: string) => get(`/sign-in${search}`, cookie ? { cookie } : {});

    it("continues upstream with the query byte-for-byte and answers 302", async () => {
        const mock = routeFetch({ [NEON]: () => json({ url: "http://127.0.0.1:61900/callback?code=x" }) });
        const e = env();
        const res = await worker.fetch(signIn(`?${query}`, COOKIE), e);
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("http://127.0.0.1:61900/callback?code=x");
        const { url, init } = sent(mock);
        expect(url).toBe(`${NEON}/oauth2/continue`);
        expect(JSON.parse(new TextDecoder().decode(init.body as ArrayBuffer))).toEqual({
            selected: true,
            oauth_query: query,
        });
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it("exchanges a social OAuth verifier on /sign-in and redirects straight to /?arrive without serving assets", async () => {
        routeFetch({
            [NEON]: () =>
                json(
                    { session: { id: "s1" }, user: { id: "u1" } },
                    200,
                    setCookies(
                        "__Secure-neon-auth.session_token=fresh; Domain=neon.tech; Secure; SameSite=None; Path=/",
                    ),
                ),
        });
        const e = env();
        const res = await worker.fetch(
            signIn("?neon_auth_session_verifier=v1", "__Secure-neon-auth.session_challenge=chal"),
            e,
        );
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("/?arrive");
        expect(res.headers.get("set-cookie")).toContain("__Secure-neon-auth.session_token=fresh");
        expect(res.headers.get("set-cookie")).toContain("SameSite=Lax");
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it("exchanges a verifier and continues app OAuth on /sign-in without serving assets", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                json(
                    { session: { id: "s1" }, user: { id: "u1" } },
                    200,
                    setCookies("__Secure-neon-auth.session_token=fresh; Path=/; SameSite=None"),
                ),
            [`${NEON}/oauth2/continue`]: () => json({ url: "http://127.0.0.1:61900/callback?code=x" }),
        });
        const e = env();
        const res = await worker.fetch(
            signIn(`?${query}&neon_auth_session_verifier=v1`, "__Secure-neon-auth.session_challenge=chal"),
            e,
        );
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("http://127.0.0.1:61900/callback?code=x");
        expect(res.headers.get("set-cookie")).toContain("__Secure-neon-auth.session_token=fresh");
        expect(mock).toHaveBeenCalledTimes(2);
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it.each([
        ["no query", ""],
        ["no sig", "?client_id=c1"],
    ])("redirects a signed-in direct /sign-in visit (%s) straight to / without serving assets", async (_, search) => {
        const mock = routeFetch({ [NEON]: () => json({ session: { id: "s1" }, user: { id: "u1" } }) });
        const e = env();
        const res = await worker.fetch(signIn(search, COOKIE), e);
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("/");
        expect(mock).toHaveBeenCalledTimes(1);
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it.each([
        ["no cookie", `?${query}`, undefined],
        ["only a session challenge cookie", `?${query}`, "__Secure-neon-auth.session_challenge=chal"],
        ["prompt=login", `?${query}&prompt=login`, COOKIE],
        ["prompt=create", `?${query}&prompt=create`, COOKIE],
    ])("serves the page with %s and makes no upstream call", async (_, search, cookie) => {
        const mock = routeFetch({});
        const e = env();
        await worker.fetch(signIn(search, cookie), e);
        expect(mock).not.toHaveBeenCalled();
        expect(e.ASSETS.fetch).toHaveBeenCalledTimes(1);
    });

    it("serves the page without calling upstream when rate limited", async () => {
        const mock = routeFetch({});
        const e = env({ AUTH_LIMITER: limiter(0) });
        await worker.fetch(signIn(`?${query}`, COOKIE), e);
        expect(mock).not.toHaveBeenCalled();
        expect(e.ASSETS.fetch).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["an error", () => json({ message: "no" }, 401)],
        ["a missing url", () => json({})],
        ["a network failure", () => Promise.reject(new Error("down"))],
    ])("serves the page when upstream gives %s", async (_, impl) => {
        routeFetch({ [NEON]: impl });
        const e = env();
        await worker.fetch(signIn(`?${query}`, COOKIE), e);
        expect(e.ASSETS.fetch).toHaveBeenCalledTimes(1);
    });
});

describe("signed-out page redirects", () => {
    it("redirects cookie-less / and /allow to /sign-in while preserving /allow query params", async () => {
        const e = env();
        const home = await worker.fetch(get("/"), e);
        expect(home.status).toBe(302);
        expect(home.headers.get("location")).toBe("/sign-in");
        expect(home.headers.get("cache-control")).toBe("no-store");

        const allow = await worker.fetch(get("/allow?client_id=c1&state=a%20b&sig=s1"), e);
        expect(allow.status).toBe(302);
        expect(allow.headers.get("location")).toBe("/sign-in?client_id=c1&state=a%20b&sig=s1");
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it("serves the page on / and /allow when a session cookie or verifier is present", async () => {
        const e = env();
        await worker.fetch(get("/", { cookie: COOKIE }), e);
        await worker.fetch(get("/?neon_auth_session_verifier=v1"), e);
        await worker.fetch(get("/allow?client_id=c1", { cookie: COOKIE }), e);
        expect(e.ASSETS.fetch).toHaveBeenCalledTimes(3);
    });
});
