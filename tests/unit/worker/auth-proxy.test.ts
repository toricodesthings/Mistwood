import { afterEach, describe, expect, it, vi } from "vitest";
import {
    continueSignIn,
    fetchNeonAuth,
    neonCookies,
    proxyAuth,
    sessionUser,
    tooManyTries,
} from "../../../worker/auth-proxy";
import { COOKIE, NEON, ORIGIN, json, limiter, makeEnv, post, routeFetch, setCookies } from "../../support/worker";

afterEach(() => vi.unstubAllGlobals());

const get = (path: string, headers: Record<string, string> = {}) => new Request(`${ORIGIN}${path}`, { headers });
const proxy = (request: Request, env = makeEnv()) => proxyAuth(request, env, new URL(request.url));
const sent = (mock: ReturnType<typeof routeFetch>, n = 0) => {
    const [url, init] = mock.mock.calls[n] as unknown as [URL, RequestInit];
    return { url: String(url), init, headers: init.headers as Headers };
};

describe("neonCookies", () => {
    it("returns nothing without a cookie header", () => {
        expect(neonCookies(get("/"))).toEqual([]);
    });

    it("keeps only Neon cookies, trimmed, in order", () => {
        const request = get("/", {
            cookie: `theme=dark;  __Secure-neon-auth.session_token=a ;__Secure-neon-auth.session_data=b; other=1`,
        });
        expect(neonCookies(request)).toEqual([
            "__Secure-neon-auth.session_token=a",
            "__Secure-neon-auth.session_data=b",
        ]);
    });

    it("ignores look-alike names", () => {
        expect(neonCookies(get("/", { cookie: "neon-auth.session_token=a; x__Secure-neon-auth.y=b" }))).toEqual([]);
    });
});

describe("tooManyTries", () => {
    it("answers 429 with a plain message, a retry hint and no caching", async () => {
        const res = tooManyTries();
        expect(res.status).toBe(429);
        expect(res.headers.get("retry-after")).toBe("60");
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.json()).toEqual({
            code: "RATE_LIMITED",
            message: "Too many tries. Wait a minute and try again.",
        });
    });
});

describe("fetchNeonAuth", () => {
    it("forwards only allowed headers and Neon cookies, and sets origin and middleware flag", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        const request = get("/x", {
            authorization: "Bearer t",
            "content-type": "application/json",
            referer: `${ORIGIN}/`,
            "user-agent": "UA",
            "x-forwarded-for": "1.1.1.1",
            cookie: `${COOKIE}; theme=dark`,
        });
        await fetchNeonAuth(makeEnv(), request, "get-session", "", ORIGIN);
        const { headers } = sent(mock);
        expect(Object.fromEntries(headers)).toEqual({
            authorization: "Bearer t",
            "content-type": "application/json",
            referer: `${ORIGIN}/`,
            "user-agent": "UA",
            origin: ORIGIN,
            "x-neon-auth-middleware": "true",
            cookie: COOKIE,
        });
    });

    it("omits the cookie header when there are no Neon cookies", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        await fetchNeonAuth(makeEnv(), get("/", { cookie: "theme=dark" }), "p", "", ORIGIN);
        expect(sent(mock).headers.has("cookie")).toBe(false);
    });

    it("builds the upstream URL from base, path and query, and never follows redirects", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        const body = new TextEncoder().encode("{}").buffer as ArrayBuffer;
        await fetchNeonAuth(makeEnv(), post("/x", {}), "sign-in/social", "?a=1&b=2", ORIGIN, body);
        const { url, init } = sent(mock);
        expect(url).toBe(`${NEON}/sign-in/social?a=1&b=2`);
        expect(init.method).toBe("POST");
        expect(init.redirect).toBe("manual");
        expect(init.body).toBe(body);
    });
});

describe("sessionUser", () => {
    it("answers 401 without calling Neon when there is no cookie and no authorization", async () => {
        const mock = routeFetch({});
        expect(await sessionUser(get("/"), makeEnv(), ORIGIN)).toEqual({ status: 401 });
        expect(mock).not.toHaveBeenCalled();
    });

    it("looks the session up as a GET to get-session using the cookies", async () => {
        const mock = routeFetch({ [NEON]: () => json({ user: { id: "u1", email: "a@b.c" } }) });
        const result = await sessionUser(post("/api/account/delete", { otp: "1" }), makeEnv(), ORIGIN);
        expect(result).toEqual({ user: { id: "u1", email: "a@b.c" }, status: 200 });
        const { url, init, headers } = sent(mock);
        expect(url).toBe(`${NEON}/get-session`);
        expect(init.method).toBe("GET");
        expect(init.body).toBeUndefined();
        expect(headers.get("cookie")).toBe(COOKIE);
    });

    it("accepts an authorization header alone", async () => {
        const mock = routeFetch({ [NEON]: () => json({ user: { id: "u1" } }) });
        const result = await sessionUser(get("/", { authorization: "Bearer t" }), makeEnv(), ORIGIN);
        expect(result.user?.id).toBe("u1");
        expect(sent(mock).headers.get("authorization")).toBe("Bearer t");
    });

    it("returns no user and the upstream status when the session is rejected", async () => {
        routeFetch({ [NEON]: () => json({ message: "no" }, 401) });
        expect(await sessionUser(get("/", { cookie: COOKIE }), makeEnv(), ORIGIN)).toEqual({
            user: undefined,
            status: 401,
        });
    });

    it("returns no user when the body is null or not JSON", async () => {
        routeFetch({ [NEON]: () => json(null) });
        expect((await sessionUser(get("/", { cookie: COOKIE }), makeEnv(), ORIGIN)).user).toBeUndefined();
        routeFetch({ [NEON]: () => new Response("<html>", { status: 200 }) });
        expect(await sessionUser(get("/", { cookie: COOKIE }), makeEnv(), ORIGIN)).toEqual({
            user: undefined,
            status: 200,
        });
    });

    it("reports network_error when Neon is unreachable", async () => {
        routeFetch({ [NEON]: () => Promise.reject(new TypeError("down")) });
        expect(await sessionUser(get("/", { cookie: COOKIE }), makeEnv(), ORIGIN)).toEqual({
            status: "network_error",
        });
    });
});

describe("proxyAuth: request gate", () => {
    it("lets GET and HEAD through without an Origin", async () => {
        const mock = routeFetch({ [NEON]: () => json({ ok: true }) });
        expect((await proxy(get("/api/auth/list-sessions", { cookie: COOKIE }))).status).toBe(200);
        const head = new Request(`${ORIGIN}/api/auth/list-sessions`, { method: "HEAD", headers: { cookie: COOKIE } });
        expect((await proxy(head)).status).toBe(200);
        expect(mock).toHaveBeenCalledTimes(2);
    });

    it.each([
        ["missing", undefined],
        ["cross-site", "https://evil.test"],
        ["same host, other scheme", "http://account.test"],
        ["same host, other port", "https://account.test:8443"],
    ])("rejects a body request with a %s Origin and never calls Neon", async (_, origin) => {
        const mock = routeFetch({});
        const headers: Record<string, string> = origin ? { origin } : {};
        const request = new Request(`${ORIGIN}/api/auth/sign-out`, { method: "POST", headers, body: "{}" });
        const res = await proxy(request);
        expect(res.status).toBe(403);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(mock).not.toHaveBeenCalled();
    });

    it.each(["PUT", "PATCH", "DELETE"])("applies the Origin check to %s too", async (method) => {
        routeFetch({});
        const request = new Request(`${ORIGIN}/api/auth/x`, { method, body: "{}" });
        expect((await proxy(request)).status).toBe(403);
    });

    it("rejects an oversized declared Content-Length with 413 before reading", async () => {
        const mock = routeFetch({});
        const res = await proxy(post("/api/auth/update-user", "{}", { "content-length": "16385" }));
        expect(res.status).toBe(413);
        expect(mock).not.toHaveBeenCalled();
    });

    it("rejects an oversized actual body with 413, and accepts exactly the limit", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        expect((await proxy(post("/api/auth/update-user", "x".repeat(16_385)))).status).toBe(413);
        expect(mock).not.toHaveBeenCalled();
        expect((await proxy(post("/api/auth/update-user", "x".repeat(16_384)))).status).toBe(200);
    });
});

describe("proxyAuth: rate limits", () => {
    it("blocks every request when the general limiter says no, keyed by client IP", async () => {
        const mock = routeFetch({});
        const AUTH_LIMITER = limiter(false);
        const res = await proxy(
            get("/api/auth/list-sessions", { "cf-connecting-ip": "9.9.9.9" }),
            makeEnv({ AUTH_LIMITER }),
        );
        expect(res.status).toBe(429);
        expect(AUTH_LIMITER.limit).toHaveBeenCalledWith({ key: "9.9.9.9" });
        expect(mock).not.toHaveBeenCalled();
    });

    it("keys by 'unknown' when no client IP is present", async () => {
        routeFetch({ [NEON]: () => json({}) });
        const AUTH_LIMITER = limiter(true);
        await proxy(get("/api/auth/list-sessions", { cookie: COOKIE }), makeEnv({ AUTH_LIMITER }));
        expect(AUTH_LIMITER.limit).toHaveBeenCalledWith({ key: "unknown" });
    });

    it.each([
        "sign-in/social",
        "sign-in/email-otp",
        "email-otp/send-verification-otp",
        "email-otp/check-verification-otp",
    ])("applies the sensitive limiter to POST %s", async (path) => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        const AUTH_SENSITIVE_LIMITER = limiter(false);
        const res = await proxy(post(`/api/auth/${path}`, { email: "a@b.c" }), makeEnv({ AUTH_SENSITIVE_LIMITER }));
        expect(res.status).toBe(429);
        expect(mock).not.toHaveBeenCalled();
    });

    it("does not apply the sensitive limiter to other POSTs or to GETs", async () => {
        routeFetch({ [NEON]: () => json({}) });
        const AUTH_SENSITIVE_LIMITER = limiter(false);
        const env = makeEnv({ AUTH_SENSITIVE_LIMITER });
        expect((await proxy(post("/api/auth/update-user", { name: "x" }), env)).status).toBe(200);
        expect((await proxy(get("/api/auth/sign-in/social", { cookie: COOKIE }), env)).status).toBe(200);
        expect(AUTH_SENSITIVE_LIMITER.limit).not.toHaveBeenCalled();
    });

    it("works with no limiters bound", async () => {
        routeFetch({ [NEON]: () => json({}) });
        expect((await proxy(post("/api/auth/sign-in/social", {}))).status).toBe(200);
    });

    it("limits sign-in codes per email, hashed, trimmed and case-folded", async () => {
        routeFetch({ [NEON]: () => json({}) });
        const AUTH_EMAIL_LIMITER = limiter(true);
        const env = makeEnv({ AUTH_EMAIL_LIMITER });
        const path = "/api/auth/email-otp/send-verification-otp";
        await proxy(post(path, { email: "  A@B.C " }), env);
        await proxy(post(path, { email: "a@b.c" }), env);
        const keys = AUTH_EMAIL_LIMITER.limit.mock.calls.map(([arg]) => arg.key);
        expect(keys[0]).toBe(keys[1]);
        expect(keys[0]).toMatch(/^[0-9a-f]{64}$/);
        expect(keys[0]).not.toContain("a@b.c");
    });

    it("answers 429 without calling Neon when the email limiter says no", async () => {
        const mock = routeFetch({});
        const env = makeEnv({ AUTH_EMAIL_LIMITER: limiter(false) });
        const res = await proxy(post("/api/auth/email-otp/send-verification-otp", { email: "a@b.c" }), env);
        expect(res.status).toBe(429);
        expect(mock).not.toHaveBeenCalled();
    });

    it.each([
        ["no email", {}],
        ["a blank email", { email: "   " }],
        ["a non-string email", { email: 42 }],
        ["a body that isn't JSON", "not json"],
    ])("skips the email limiter for %s and lets Neon answer", async (_, body) => {
        const mock = routeFetch({ [NEON]: () => json({ error: "bad" }, 400) });
        const AUTH_EMAIL_LIMITER = limiter(false);
        const res = await proxy(
            post("/api/auth/email-otp/send-verification-otp", body),
            makeEnv({ AUTH_EMAIL_LIMITER }),
        );
        expect(res.status).toBe(400);
        expect(AUTH_EMAIL_LIMITER.limit).not.toHaveBeenCalled();
        expect(mock).toHaveBeenCalledTimes(1);
    });

    it("applies the email limiter only to the send-code path", async () => {
        routeFetch({ [NEON]: () => json({}) });
        const AUTH_EMAIL_LIMITER = limiter(false);
        const res = await proxy(
            post("/api/auth/email-otp/check-verification-otp", { email: "a@b.c" }),
            makeEnv({ AUTH_EMAIL_LIMITER }),
        );
        expect(res.status).toBe(200);
        expect(AUTH_EMAIL_LIMITER.limit).not.toHaveBeenCalled();
    });
});

describe("proxyAuth: signed-out get-session", () => {
    it("answers null at the edge without calling Neon", async () => {
        const mock = routeFetch({});
        const res = await proxy(get("/api/auth/get-session"));
        expect(await res.json()).toBeNull();
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(mock).not.toHaveBeenCalled();
    });

    it.each([
        ["a Neon cookie", get("/api/auth/get-session", { cookie: COOKIE })],
        ["an authorization header", get("/api/auth/get-session", { authorization: "Bearer t" })],
        ["a session verifier", get("/api/auth/get-session?neon_auth_session_verifier=v")],
    ])("asks Neon when there is %s", async (_, request) => {
        const mock = routeFetch({ [NEON]: () => json({ user: { id: "u" } }) });
        expect(await (await proxy(request)).json()).toEqual({ user: { id: "u" } });
        expect(mock).toHaveBeenCalledTimes(1);
    });

    it("keeps the verifier in the upstream query", async () => {
        const mock = routeFetch({ [NEON]: () => json(null) });
        await proxy(get("/api/auth/get-session?neon_auth_session_verifier=v"));
        expect(sent(mock).url).toBe(`${NEON}/get-session?neon_auth_session_verifier=v`);
    });

    it("does not short-circuit for a non-cookie request to another path", async () => {
        const mock = routeFetch({ [NEON]: () => json([]) });
        await proxy(get("/api/auth/list-sessions"));
        expect(mock).toHaveBeenCalledTimes(1);
    });
});

describe("proxyAuth: response", () => {
    it("passes status and the three allowed headers, drops the rest, and forbids caching", async () => {
        routeFetch({
            [NEON]: () =>
                new Response("{}", {
                    status: 201,
                    headers: {
                        "content-type": "application/json",
                        location: "/next",
                        "x-neon-ret-request-id": "r1",
                        server: "neon",
                        "x-secret": "leak",
                    },
                }),
        });
        const res = await proxy(post("/api/auth/update-user", { name: "x" }));
        expect(res.status).toBe(201);
        expect(res.headers.get("content-type")).toBe("application/json");
        expect(res.headers.get("location")).toBe("/next");
        expect(res.headers.get("x-neon-ret-request-id")).toBe("r1");
        expect(res.headers.get("server")).toBeNull();
        expect(res.headers.get("x-secret")).toBeNull();
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    });

    it("returns upstream redirects as-is instead of following them", async () => {
        routeFetch({ [NEON]: () => new Response(null, { status: 302, headers: { location: "https://app.test/cb" } }) });
        const res = await proxy(post("/api/auth/sign-in/social", { provider: "google" }));
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("https://app.test/cb");
    });

    it("passes upstream errors through unchanged", async () => {
        routeFetch({ [NEON]: () => json({ message: "Invalid OTP" }, 400) });
        const res = await proxy(post("/api/auth/sign-in/email-otp", { email: "a@b.c", otp: "000000" }));
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ message: "Invalid OTP" });
    });

    it("rewrites every Set-Cookie into a first-party cookie", async () => {
        routeFetch({
            [NEON]: () =>
                new Response("{}", {
                    headers: setCookies(
                        "__Secure-neon-auth.session_token=abc; Path=/; Domain=neon.tech; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=60",
                        "__Secure-neon-auth.session_data=def; Path=/; samesite=strict; domain=x.test",
                    ),
                }),
        });
        const res = await proxy(post("/api/auth/sign-in/email-otp", { email: "a@b.c", otp: "1" }));
        expect(res.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=abc; Path=/; HttpOnly; Max-Age=60; Secure; SameSite=Lax",
            "__Secure-neon-auth.session_data=def; Path=/; Secure; SameSite=Lax",
        ]);
    });

    it.each([
        ["GET", () => get("/api/auth/list-sessions", { cookie: COOKIE })],
        ["POST", () => post("/api/auth/sign-in/email-otp", { email: "a@b.c", otp: "1" })],
    ])("answers 502 with no caching when Neon is unreachable on a %s", async (_, request) => {
        routeFetch({ [NEON]: () => Promise.reject(new TypeError("down")) });
        const res = await proxy(request());
        expect(res.status).toBe(502);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(res.headers.getSetCookie()).toEqual([]);
    });

    it("sends the browser's own origin upstream, not the client's header", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        await proxy(post("/api/auth/sign-out", {}));
        expect(sent(mock).headers.get("origin")).toBe(ORIGIN);
    });
});

describe("continueSignIn", () => {
    const url = (query: string) => new URL(`${ORIGIN}/sign-in${query}`);
    const visit = (query: string, headers: Record<string, string> = { cookie: COOKIE }) => {
        const u = url(query);
        return continueSignIn(new Request(u, { headers }), makeEnv(), u);
    };
    const oauth = (target: unknown = "https://app.test/cb?code=1", cookies?: Headers) =>
        routeFetch({
            [`${NEON}/oauth2/continue`]: () => new Response(JSON.stringify({ url: target }), { headers: cookies }),
        });

    it("redirects straight back to the app and sends the query byte-for-byte", async () => {
        const mock = oauth();
        const query = "?client_id=c&scope=openid+email&sig=abc%2B&state=s";
        const res = await visit(query);
        expect(res?.status).toBe(302);
        expect(res?.headers.get("location")).toBe("https://app.test/cb?code=1");
        expect(res?.headers.get("cache-control")).toBe("no-store");
        const { init, headers } = sent(mock);
        expect(init.method).toBe("POST");
        expect(JSON.parse(new TextDecoder().decode(init.body as ArrayBuffer))).toEqual({
            selected: true,
            oauth_query: query.slice(1),
        });
        expect(headers.get("cookie")).toBe(COOKIE);
    });

    it("passes refreshed session cookies on as first-party cookies", async () => {
        oauth(
            "https://app.test/cb",
            setCookies("__Secure-neon-auth.session_token=new; Domain=neon.tech; SameSite=None"),
        );
        const res = await visit("?sig=abc");
        expect(res?.headers.getSetCookie()).toEqual(["__Secure-neon-auth.session_token=new; Secure; SameSite=Lax"]);
    });

    it.each([
        ["the app asked for a fresh sign-in", "?sig=abc&prompt=login"],
        ["the app asked to create an account", "?sig=abc&prompt=create"],
        ["login is among several prompts", "?sig=abc&prompt=select_account%20login"],
    ])("leaves the page alone when %s", async (_, query) => {
        const mock = oauth();
        expect(await visit(query)).toBeUndefined();
        expect(mock).not.toHaveBeenCalled();
    });

    it.each(["none", "consent", "select_account"])("still continues for prompt=%s", async (prompt) => {
        oauth();
        expect((await visit(`?sig=abc&prompt=${prompt}`))?.status).toBe(302);
    });

    it("leaves the page alone when there is no Neon session cookie", async () => {
        const mock = oauth();
        expect(await visit("?sig=abc", { cookie: "theme=dark" })).toBeUndefined();
        expect(await visit("?sig=abc", { cookie: "__Secure-neon-auth.session_challenge=chal" })).toBeUndefined();
        expect(mock).not.toHaveBeenCalled();
    });

    it("redirects an already-signed-in direct /sign-in visit straight to /", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                new Response(JSON.stringify({ user: { id: "u1" }, session: { id: "s1" } }), {
                    headers: setCookies("__Secure-neon-auth.session_token=refreshed; Domain=neon.tech; SameSite=None"),
                }),
        });
        const res = await visit("");
        expect(res?.status).toBe(302);
        expect(res?.headers.get("location")).toBe("/");
        expect(res?.headers.get("cache-control")).toBe("no-store");
        expect(res?.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=refreshed; Secure; SameSite=Lax",
        ]);
        expect(sent(mock).url).toBe(`${NEON}/get-session`);
    });

    it("leaves a direct /sign-in visit alone when the session cookie is expired or Neon fails", async () => {
        routeFetch({ [`${NEON}/get-session`]: () => json(null) });
        expect(await visit("")).toBeUndefined();
        routeFetch({ [`${NEON}/get-session`]: () => json({}, 401) });
        expect(await visit("?client_id=c")).toBeUndefined();
        routeFetch({ [`${NEON}/get-session`]: () => Promise.reject(new TypeError("down")) });
        expect(await visit("")).toBeUndefined();
    });

    it("exchanges a social OAuth verifier on direct /sign-in and redirects to /?arrive with first-party cookies", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                new Response(JSON.stringify({ user: { id: "u1" }, session: { id: "s1" } }), {
                    headers: setCookies(
                        "__Secure-neon-auth.session_token=fresh; Path=/; Domain=neon.tech; HttpOnly; SameSite=None",
                        "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0",
                    ),
                }),
        });
        const res = await visit("?neon_auth_session_verifier=tok%2B1", {
            cookie: "__Secure-neon-auth.session_challenge=chal",
        });
        expect(res?.status).toBe(302);
        expect(res?.headers.get("location")).toBe("/?arrive");
        expect(res?.headers.get("cache-control")).toBe("no-store");
        expect(res?.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=fresh; Path=/; HttpOnly; Secure; SameSite=Lax",
            "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0; Secure; SameSite=Lax",
        ]);
        const { url: calledUrl, headers } = sent(mock);
        expect(calledUrl).toBe(`${NEON}/get-session?neon_auth_session_verifier=tok%2B1`);
        expect(headers.get("cookie")).toBe("__Secure-neon-auth.session_challenge=chal");
    });

    it("exchanges a verifier and continues app OAuth with the signed query preserved byte-for-byte", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                new Response(JSON.stringify({ user: { id: "u1" }, session: { id: "s1" } }), {
                    headers: setCookies(
                        "__Secure-neon-auth.session_token=fresh; Path=/; Domain=neon.tech; SameSite=None",
                        "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0",
                    ),
                }),
            [`${NEON}/oauth2/continue`]: () =>
                new Response(JSON.stringify({ url: "https://app.test/cb?code=1" }), {
                    headers: setCookies("__Secure-neon-auth.session_data=d1; Domain=neon.tech; SameSite=None"),
                }),
        });
        const signed = "client_id=c&scope=openid+email&sig=abc%2B&state=s";
        const res = await visit(`?${signed}&neon_auth_session_verifier=v1`, {
            cookie: "__Secure-neon-auth.session_challenge=chal",
        });
        expect(res?.status).toBe(302);
        expect(res?.headers.get("location")).toBe("https://app.test/cb?code=1");
        expect(res?.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=fresh; Path=/; Secure; SameSite=Lax",
            "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0; Secure; SameSite=Lax",
            "__Secure-neon-auth.session_data=d1; Secure; SameSite=Lax",
        ]);
        const second = sent(mock, 1);
        expect(second.url).toBe(`${NEON}/oauth2/continue`);
        expect(second.headers.get("cookie")).toBe("__Secure-neon-auth.session_token=fresh");
        expect(JSON.parse(new TextDecoder().decode(second.init.body as ArrayBuffer))).toEqual({
            selected: true,
            oauth_query: signed,
        });
    });

    it("continues app OAuth after a fresh social sign-in even when prompt=login was requested", async () => {
        routeFetch({
            [`${NEON}/get-session`]: () =>
                new Response(JSON.stringify({ user: { id: "u1" }, session: { id: "s1" } }), {
                    headers: setCookies("__Secure-neon-auth.session_token=fresh; Path=/"),
                }),
            [`${NEON}/oauth2/continue`]: () => json({ url: "https://app.test/cb?code=2" }),
        });
        const res = await visit("?sig=abc&prompt=login&neon_auth_session_verifier=v1", {
            cookie: "__Secure-neon-auth.session_challenge=chal",
        });
        expect(res?.status).toBe(302);
        expect(res?.headers.get("location")).toBe("https://app.test/cb?code=2");
    });

    it("falls back to / and keeps exchanged cookies when oauth2/continue fails after verifier exchange", async () => {
        routeFetch({
            [`${NEON}/get-session`]: () =>
                new Response(JSON.stringify({ user: { id: "u1" }, session: { id: "s1" } }), {
                    headers: setCookies("__Secure-neon-auth.session_token=fresh; Path=/"),
                }),
            [`${NEON}/oauth2/continue`]: () => json({ message: "expired" }, 400),
        });
        const res = await visit("?sig=abc&neon_auth_session_verifier=v1", {
            cookie: "__Secure-neon-auth.session_challenge=chal",
        });
        expect(res?.status).toBe(302);
        expect(res?.headers.get("location")).toBe("/");
        expect(res?.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=fresh; Path=/; Secure; SameSite=Lax",
        ]);
    });

    it("leaves the page alone when a verifier is rejected, empty, or rate limited", async () => {
        routeFetch({ [`${NEON}/get-session`]: () => json(null) });
        expect(await visit("?neon_auth_session_verifier=bad", {})).toBeUndefined();
        routeFetch({ [`${NEON}/get-session`]: () => json({}, 401) });
        expect(await visit("?neon_auth_session_verifier=bad", {})).toBeUndefined();

        const mock = routeFetch({});
        expect(await visit("?neon_auth_session_verifier=", {})).toBeUndefined();
        const u = url("?neon_auth_session_verifier=v1");
        expect(await continueSignIn(new Request(u), makeEnv({ AUTH_LIMITER: limiter(false) }), u)).toBeUndefined();
        expect(mock).not.toHaveBeenCalled();
    });

    it("leaves the page alone when rate limited, without calling Neon", async () => {
        const mock = oauth();
        const u = url("?sig=abc");
        const limited = limiter(false);
        const res = await continueSignIn(
            new Request(u, { headers: { cookie: COOKIE } }),
            makeEnv({ AUTH_LIMITER: limited }),
            u,
        );
        expect(res).toBeUndefined();
        expect(limited.limit).toHaveBeenCalledWith({ key: "unknown" });
        expect(mock).not.toHaveBeenCalled();
    });

    it("leaves the page alone when Neon fails, is unreachable, or answers oddly", async () => {
        routeFetch({ [NEON]: () => json({}, 401) });
        expect(await visit("?sig=abc")).toBeUndefined();
        routeFetch({ [NEON]: () => Promise.reject(new TypeError("down")) });
        expect(await visit("?sig=abc")).toBeUndefined();
        routeFetch({ [NEON]: () => new Response("<html>") });
        expect(await visit("?sig=abc")).toBeUndefined();
        oauth(42);
        expect(await visit("?sig=abc")).toBeUndefined();
        routeFetch({ [NEON]: () => json({}) });
        expect(await visit("?sig=abc")).toBeUndefined();
    });
});
