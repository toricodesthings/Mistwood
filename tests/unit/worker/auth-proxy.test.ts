import { afterEach, describe, expect, it, vi } from "vitest";
import {
    continueSignIn,
    fetchNeonAuth,
    neonCookies,
    proxyAuth,
    sessionUser,
    tooManyTries,
} from "../../../worker/auth-proxy";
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

afterEach(() => vi.unstubAllGlobals());

const sized = (bytes: number) => `{"a":"${"x".repeat(bytes - 8)}"}`;

const proxy = (request: Request, env = makeEnv()) => proxyAuth(request, env, new URL(request.url));

describe("neonCookies & tooManyTries", () => {
    it("keeps only Neon cookies, trimmed, in order, ignoring look-alikes", () => {
        expect(neonCookies(get("/"))).toEqual([]);
        expect(
            neonCookies(
                get("/", {
                    cookie: "theme=dark;  __Secure-neon-auth.session_token=a ;__Secure-neon-auth.session_data=b; other=1",
                }),
            ),
        ).toEqual(["__Secure-neon-auth.session_token=a", "__Secure-neon-auth.session_data=b"]);
        expect(neonCookies(get("/", { cookie: "neon-auth.session_token=a; x__Secure-neon-auth.y=b" }))).toEqual([]);
    });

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
        expect(Object.fromEntries(sent(mock).headers)).toEqual({
            authorization: "Bearer t",
            "content-type": "application/json",
            referer: `${ORIGIN}/`,
            "user-agent": "UA",
            origin: ORIGIN,
            "x-neon-auth-middleware": "true",
            cookie: COOKIE,
        });
    });

    it("omits cookie when no Neon cookies exist, builds upstream URL, and never follows redirects", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        await fetchNeonAuth(makeEnv(), get("/", { cookie: "theme=dark" }), "p", "", ORIGIN);
        expect(sent(mock).headers.has("cookie")).toBe(false);

        const body = new TextEncoder().encode("{}").buffer as ArrayBuffer;
        await fetchNeonAuth(makeEnv(), post("/x", {}), "sign-in/social", "?a=1&b=2", ORIGIN, body);
        const { url, init } = sent(mock, 1);
        expect(url).toBe(`${NEON}/sign-in/social?a=1&b=2`);
        expect(init.method).toBe("POST");
        expect(init.redirect).toBe("manual");
        expect(init.body).toBe(body);
    });

    it.each([
        ["another origin", "https://evil.test/get-session"],
        ["a path above the issuer's", "../../admin"],
    ])("never sends the session to %s", async (_, path) => {
        const mock = routeFetch({});
        expect((await fetchNeonAuth(makeEnv(), get("/", { cookie: COOKIE }), path, "", ORIGIN)).status).toBe(400);
        expect(mock).not.toHaveBeenCalled();
    });

    it("reaches the same address when the issuer's base URL ends in a slash", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        await fetchNeonAuth(makeEnv({ NEON_AUTH_BASE_URL: `${NEON}/` }), get("/"), "get-session", "", ORIGIN);
        expect(sent(mock).url).toBe(`${NEON}/get-session`);
    });
});

describe("sessionUser", () => {
    it("answers 401 without calling Neon when there is no cookie and no authorization", async () => {
        const mock = routeFetch({});
        expect(await sessionUser(get("/"), makeEnv(), ORIGIN)).toEqual({ status: 401 });
        expect(mock).not.toHaveBeenCalled();
    });

    it("looks up session as GET with cookies or authorization header", async () => {
        const mock = routeFetch({ [NEON]: () => json({ user: { id: "u1", email: "a@b.c" } }) });
        expect(await sessionUser(post("/api/account/delete", { otp: "1" }), makeEnv(), ORIGIN)).toEqual({
            user: { id: "u1", email: "a@b.c" },
            status: 200,
        });
        const { url, init, headers } = sent(mock);
        expect([url, init.method, init.body, headers.get("cookie")]).toEqual([
            `${NEON}/get-session`,
            "GET",
            undefined,
            COOKIE,
        ]);

        expect((await sessionUser(get("/", { authorization: "Bearer t" }), makeEnv(), ORIGIN)).user?.id).toBe("u1");
        expect(sent(mock, 1).headers.get("authorization")).toBe("Bearer t");
    });

    it.each([
        ["rejected session", () => json({ message: "no" }, 401), { user: undefined, status: 401 }],
        ["null body", () => json(null), { user: undefined, status: 200 }],
        ["non-JSON body", () => new Response("<html>", { status: 200 }), { status: "network_error" }],
        ["network error", () => Promise.reject(new TypeError("down")), { status: "network_error" }],
    ])("handles %s", async (_, impl, expected) => {
        routeFetch({ [NEON]: impl });
        expect(await sessionUser(get("/", { cookie: COOKIE }), makeEnv(), ORIGIN)).toEqual(expected);
    });
});

describe("proxyAuth: request gate", () => {
    it("lets GET and HEAD through without an Origin", async () => {
        const mock = routeFetch({ [NEON]: () => json({ ok: true }) });
        expect((await proxy(get("/api/auth/list-sessions", { cookie: COOKIE }))).status).toBe(200);
        expect(
            (
                await proxy(
                    new Request(`${ORIGIN}/api/auth/list-sessions`, { method: "HEAD", headers: { cookie: COOKIE } }),
                )
            ).status,
        ).toBe(200);
        expect(mock).toHaveBeenCalledTimes(2);
    });

    it.each([
        ["missing", undefined],
        ["cross-site", "https://evil.test"],
        ["same host, other scheme", "http://account.test"],
        ["same host, other port", "https://account.test:8443"],
    ])("rejects a body request with a %s Origin and never calls Neon", async (_, origin) => {
        const mock = routeFetch({});
        const res = await proxy(
            new Request(`${ORIGIN}/api/auth/sign-out`, {
                method: "POST",
                headers: origin ? { origin } : {},
                body: "{}",
            }),
        );
        expect(res.status).toBe(403);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(mock).not.toHaveBeenCalled();
    });

    it.each(["PUT", "PATCH", "DELETE"])("applies the Origin check to %s too", async (method) => {
        routeFetch({});
        expect((await proxy(new Request(`${ORIGIN}/api/auth/x`, { method, body: "{}" }))).status).toBe(403);
    });

    it("rejects oversized declared or actual bodies with 413, and accepts exactly the limit", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        expect((await proxy(post("/api/auth/sign-out", "{}", { "content-length": "16385" }))).status).toBe(413);
        expect((await proxy(post("/api/auth/sign-out", sized(16_385)))).status).toBe(413);
        expect(mock).not.toHaveBeenCalled();
        expect((await proxy(post("/api/auth/sign-out", sized(16_384)))).status).toBe(200);
    });
});

describe("proxyAuth: rate limits", () => {
    it("enforces the general limiter keyed by IP (or 'unknown')", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        const blocked = limiter(false);
        expect(
            (
                await proxy(
                    get("/api/auth/list-sessions", { "cf-connecting-ip": "9.9.9.9" }),
                    makeEnv({ AUTH_LIMITER: blocked }),
                )
            ).status,
        ).toBe(429);
        expect(blocked.limit).toHaveBeenCalledWith({ key: "9.9.9.9" });
        expect(mock).not.toHaveBeenCalled();

        const allowed = limiter(true);
        await proxy(get("/api/auth/list-sessions", { cookie: COOKIE }), makeEnv({ AUTH_LIMITER: allowed }));
        expect(allowed.limit).toHaveBeenCalledWith({ key: "unknown" });
    });

    it.each([
        "sign-in/social",
        "sign-in/email-otp",
        "email-otp/send-verification-otp",
        "email-otp/check-verification-otp",
    ])("applies the sensitive limiter to POST %s", async (path) => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        const res = await proxy(
            post(`/api/auth/${path}`, { email: "a@b.c" }),
            makeEnv({ AUTH_SENSITIVE_LIMITER: limiter(false) }),
        );
        expect(res.status).toBe(429);
        expect(mock).not.toHaveBeenCalled();
    });

    it("does not apply the sensitive limiter to other POSTs, GETs, or when unbound", async () => {
        routeFetch({ [NEON]: () => json({}) });
        const AUTH_SENSITIVE_LIMITER = limiter(false);
        const env = makeEnv({ AUTH_SENSITIVE_LIMITER });
        expect((await proxy(post("/api/auth/update-user", { name: "x" }), env)).status).toBe(200);
        expect((await proxy(get("/api/auth/sign-in/social", { cookie: COOKIE }), env)).status).toBe(200);
        expect(AUTH_SENSITIVE_LIMITER.limit).not.toHaveBeenCalled();
        expect((await proxy(post("/api/auth/sign-in/social", {}))).status).toBe(200);
    });

    it("limits sign-in codes per hashed, normalized email and blocks with 429", async () => {
        const mock = routeFetch({ [NEON]: () => json({}) });
        const AUTH_EMAIL_LIMITER = limiter(true);
        const path = "/api/auth/email-otp/send-verification-otp";
        await proxy(post(path, { email: "  A@B.C " }), makeEnv({ AUTH_EMAIL_LIMITER }));
        await proxy(post(path, { email: "a@b.c" }), makeEnv({ AUTH_EMAIL_LIMITER }));
        const keys = AUTH_EMAIL_LIMITER.limit.mock.calls.map(([arg]) => arg.key);
        expect(keys[0]).toBe(keys[1]);
        expect(keys[0]).toMatch(/^[0-9a-f]{64}$/);
        expect(keys[0]).not.toContain("a@b.c");

        const callsBefore = mock.mock.calls.length;
        expect(
            (await proxy(post(path, { email: "a@b.c" }), makeEnv({ AUTH_EMAIL_LIMITER: limiter(false) }))).status,
        ).toBe(429);
        expect(mock).toHaveBeenCalledTimes(callsBefore);
    });

    it.each([
        ["no email", {}],
        ["a blank email", { email: "   " }],
        ["a non-string email", { email: 42 }],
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
        const request = post("/api/auth/sign-in/email-otp", { email: "a@b.c" });
        expect((await proxy(request, makeEnv({ AUTH_EMAIL_LIMITER }))).status).toBe(200);
        expect(AUTH_EMAIL_LIMITER.limit).not.toHaveBeenCalled();
    });
});

describe("proxyAuth: what gets forwarded", () => {
    it.each([
        "sign-up/email",
        "sign-in/email",
        "organization/create",
        "get-session/",
        "email-otp//send-verification-otp",
    ])("answers 404 for %s without asking Neon", async (path) => {
        const mock = routeFetch({});
        expect((await proxy(post(`/api/auth/${path}`, {}))).status).toBe(404);
        expect(mock).not.toHaveBeenCalled();
    });

    it("takes a password on dev only", async () => {
        routeFetch({ [NEON]: () => json({}) });
        const env = makeEnv({ DEV_MODE: "on" });
        expect((await proxy(post("/api/auth/sign-in/email", {}), env)).status).toBe(200);
        expect((await proxy(post("/api/auth/sign-up/email", {}), env)).status).toBe(404);
    });

    it.each([
        ["a foreign picture", { image: "https://tracker.example/x.png" }, 400],
        ["a look-alike origin", { image: `${ORIGIN}.evil.test/api/picture/x` }, 400],
        ["a null picture", { image: null }, 400],
        ["a body that isn't JSON", "image=x", 400],
        ["JSON that isn't an object", "42", 400],
        ["Mistwood's picture", { image: `${ORIGIN}/api/picture/x?v=1` }, 200],
        ["a name alone", { name: "x" }, 200],
    ])("checks update-user with %s", async (_, body, status) => {
        routeFetch({ [NEON]: () => json({}) });
        expect((await proxy(post("/api/auth/update-user", body))).status).toBe(status);
    });
});

describe("proxyAuth: bodies", () => {
    it("refuses a foreign picture on other paths too", async () => {
        const mock = routeFetch({});
        const image = "https://tracker.example/x.png";
        expect((await proxy(post("/api/auth/sign-in/email-otp", { image }))).status).toBe(400);
        expect(mock).not.toHaveBeenCalled();
    });

    it("refuses a form-encoded body even when it also reads as JSON", async () => {
        const mock = routeFetch({});
        const body = '{"a":"&image=https://tracker.example/x.png&b="}';
        const headers = { "content-type": "application/x-www-form-urlencoded" };
        expect((await proxy(post("/api/auth/update-user", body, headers))).status).toBe(415);
        expect(mock).not.toHaveBeenCalled();
    });
});

describe("proxyAuth: signed-out get-session", () => {
    it("answers null at the edge without calling Neon, but calls Neon for other paths", async () => {
        const mock = routeFetch({ [NEON]: () => json([]) });
        const res = await proxy(get("/api/auth/get-session"));
        expect(await res.json()).toBeNull();
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(mock).not.toHaveBeenCalled();

        await proxy(get("/api/auth/list-sessions"));
        expect(mock).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["a Neon cookie", get("/api/auth/get-session", { cookie: COOKIE }), `${NEON}/get-session`],
        ["an authorization header", get("/api/auth/get-session", { authorization: "Bearer t" }), `${NEON}/get-session`],
        [
            "a session verifier",
            get("/api/auth/get-session?neon_auth_session_verifier=v"),
            `${NEON}/get-session?neon_auth_session_verifier=v`,
        ],
    ])("asks Neon when there is %s", async (_, request, expectedUrl) => {
        const mock = routeFetch({ [NEON]: () => json({ user: { id: "u" } }) });
        expect(await (await proxy(request)).json()).toEqual({ user: { id: "u" } });
        expect(mock).toHaveBeenCalledTimes(1);
        expect(sent(mock).url).toBe(expectedUrl);
    });
});

describe("proxyAuth: response", () => {
    it("passes status and allowed headers, drops the rest, sets origin, and forbids caching", async () => {
        const mock = routeFetch({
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
        expect(sent(mock).headers.get("origin")).toBe(ORIGIN);
        expect(res.headers.get("content-type")).toBe("application/json");
        expect(res.headers.get("location")).toBe("/next");
        expect(res.headers.get("x-neon-ret-request-id")).toBe("r1");
        expect(res.headers.get("server")).toBeNull();
        expect(res.headers.get("x-secret")).toBeNull();
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    });

    it("returns upstream redirects and errors unchanged", async () => {
        routeFetch({ [NEON]: () => new Response(null, { status: 302, headers: { location: "https://app.test/cb" } }) });
        const redir = await proxy(post("/api/auth/sign-in/social", { provider: "google" }));
        expect([redir.status, redir.headers.get("location")]).toEqual([302, "https://app.test/cb"]);

        routeFetch({ [NEON]: () => json({ message: "Invalid OTP" }, 400) });
        const err = await proxy(post("/api/auth/sign-in/email-otp", { email: "a@b.c", otp: "000000" }));
        expect(err.status).toBe(400);
        expect(await err.json()).toEqual({ message: "Invalid OTP" });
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
});

describe("continueSignIn", () => {
    const url = (query: string) => new URL(`${ORIGIN}/sign-in${query}`);
    const visit = (query: string, headers: Record<string, string> = { cookie: COOKIE }, env = makeEnv()) => {
        const u = url(query);
        return continueSignIn(new Request(u, { headers }), env, u);
    };
    const oauth = (target: unknown = "https://app.test/cb?code=1", cookies?: Headers) =>
        routeFetch({
            [`${NEON}/oauth2/continue`]: () => new Response(JSON.stringify({ url: target }), { headers: cookies }),
        });
    const sessionOk = (...cookies: string[]) =>
        json({ user: { id: "u1" }, session: { id: "s1" } }, 200, setCookies(...cookies));

    it("redirects straight back to the app, sends query byte-for-byte, and rewrites cookies", async () => {
        const mock = oauth(
            "https://app.test/cb?code=1",
            setCookies("__Secure-neon-auth.session_token=new; Domain=neon.tech; SameSite=None"),
        );
        const query = "?client_id=c&scope=openid+email&sig=abc%2B&state=s";
        const res = await visit(query);
        expect([res?.status, res?.headers.get("location"), res?.headers.get("cache-control")]).toEqual([
            302,
            "https://app.test/cb?code=1",
            "no-store",
        ]);
        expect(res?.headers.getSetCookie()).toEqual(["__Secure-neon-auth.session_token=new; Secure; SameSite=Lax"]);
        const { init, headers } = sent(mock);
        expect(init.method).toBe("POST");
        expect(JSON.parse(new TextDecoder().decode(init.body as ArrayBuffer))).toEqual({
            selected: true,
            oauth_query: query.slice(1),
        });
        expect(headers.get("cookie")).toBe(COOKIE);
    });

    it("leaves the page alone when the app asked for a fresh sign-in", async () => {
        const mock = oauth();
        expect(await visit("?sig=abc&prompt=login")).toBeUndefined();
        expect(mock).not.toHaveBeenCalled();
    });

    it("leaves the page alone when there is no Neon session cookie or when rate limited", async () => {
        const mock = oauth();
        expect(await visit("?sig=abc", { cookie: "theme=dark" })).toBeUndefined();
        expect(await visit("?sig=abc", { cookie: "__Secure-neon-auth.session_challenge=chal" })).toBeUndefined();
        const limited = limiter(false);
        expect(await visit("?sig=abc", { cookie: COOKIE }, makeEnv({ AUTH_LIMITER: limited }))).toBeUndefined();
        expect(limited.limit).toHaveBeenCalledWith({ key: "unknown" });
        expect(mock).not.toHaveBeenCalled();
    });

    it("redirects an already-signed-in direct /sign-in visit straight to /", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                sessionOk("__Secure-neon-auth.session_token=refreshed; Domain=neon.tech; SameSite=None"),
        });
        const res = await visit("");
        expect([res?.status, res?.headers.get("location"), res?.headers.get("cache-control")]).toEqual([
            302,
            "/",
            "no-store",
        ]);
        expect(res?.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=refreshed; Secure; SameSite=Lax",
        ]);
        expect(sent(mock).url).toBe(`${NEON}/get-session`);
    });

    it("exchanges a social OAuth verifier on direct /sign-in and redirects to /?arrive", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                sessionOk(
                    "__Secure-neon-auth.session_token=fresh; Path=/; Domain=neon.tech; HttpOnly; SameSite=None",
                    "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0",
                ),
        });
        const res = await visit("?neon_auth_session_verifier=tok%2B1", {
            cookie: "__Secure-neon-auth.session_challenge=chal",
        });
        expect([res?.status, res?.headers.get("location"), res?.headers.get("cache-control")]).toEqual([
            302,
            "/?arrive",
            "no-store",
        ]);
        expect(res?.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=fresh; Path=/; HttpOnly; Secure; SameSite=Lax",
            "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0; Secure; SameSite=Lax",
        ]);
        expect(sent(mock).url).toBe(`${NEON}/get-session?neon_auth_session_verifier=tok%2B1`);
        expect(sent(mock).headers.get("cookie")).toBe("__Secure-neon-auth.session_challenge=chal");
    });

    it("exchanges a verifier and continues app OAuth preserving signed query and cookies", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                sessionOk(
                    "__Secure-neon-auth.session_token=fresh; Path=/; Domain=neon.tech; SameSite=None",
                    "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0",
                ),
            [`${NEON}/oauth2/continue`]: () =>
                json(
                    { url: "https://app.test/cb?code=1" },
                    200,
                    setCookies("__Secure-neon-auth.session_data=d1; Domain=neon.tech; SameSite=None"),
                ),
        });
        const signed = "client_id=c&scope=openid+email&sig=abc%2B&state=s";
        const res = await visit(`?${signed}&neon_auth_session_verifier=v1`, {
            cookie: "__Secure-neon-auth.session_challenge=chal",
        });
        expect([res?.status, res?.headers.get("location")]).toEqual([302, "https://app.test/cb?code=1"]);
        expect(res?.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=fresh; Path=/; Secure; SameSite=Lax",
            "__Secure-neon-auth.session_challenge=; Path=/; Max-Age=0; Secure; SameSite=Lax",
            "__Secure-neon-auth.session_data=d1; Secure; SameSite=Lax",
        ]);
        const second = sent(mock, 1);
        expect([second.url, second.headers.get("cookie")]).toEqual([
            `${NEON}/oauth2/continue`,
            "__Secure-neon-auth.session_token=fresh",
        ]);
        expect(JSON.parse(new TextDecoder().decode(second.init.body as ArrayBuffer))).toEqual({
            selected: true,
            oauth_query: signed,
        });
    });

    it("signs the app's odd but valid query exactly as it arrived", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () => sessionOk(),
            [`${NEON}/oauth2/continue`]: () => json({ url: "https://app.test/cb" }),
        });
        await visit("?sig=abc&flag&&%E0%A4=x&state=a%20b&neon_auth%5Fsession_verifier=v1");
        expect(JSON.parse(new TextDecoder().decode(sent(mock, 1).init.body as ArrayBuffer)).oauth_query).toBe(
            "sig=abc&flag&%E0%A4=x&state=a%20b",
        );
    });

    it("continues with the cookies the exchange left, not ones it cleared or that aren't Neon's", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () =>
                sessionOk(
                    "__Secure-neon-auth.session_token=fresh; Path=/",
                    "__Secure-neon-auth.session_data=old; Max-Age=0",
                    "tracking=1; Path=/",
                    "malformed",
                ),
            [`${NEON}/oauth2/continue`]: () => json({ url: "https://app.test/cb" }),
        });
        const cookie = "__Secure-neon-auth.session_data=old; __Secure-neon-auth.kept=1; __Secure-neon-auth.broken";
        await visit("?sig=abc&neon_auth_session_verifier=v1", { cookie });
        expect(sent(mock, 1).headers.get("cookie")).toBe(
            "__Secure-neon-auth.kept=1; __Secure-neon-auth.session_token=fresh",
        );
    });

    it("continues app OAuth after fresh social sign-in even with prompt=login, or falls back to / if continue fails", async () => {
        routeFetch({
            [`${NEON}/get-session`]: () => sessionOk("__Secure-neon-auth.session_token=fresh; Path=/"),
            [`${NEON}/oauth2/continue`]: () => json({ url: "https://app.test/cb?code=2" }),
        });
        const ok = await visit("?sig=abc&prompt=login&neon_auth_session_verifier=v1", {
            cookie: "__Secure-neon-auth.session_challenge=chal",
        });
        expect([ok?.status, ok?.headers.get("location")]).toEqual([302, "https://app.test/cb?code=2"]);

        routeFetch({
            [`${NEON}/get-session`]: () => sessionOk("__Secure-neon-auth.session_token=fresh; Path=/"),
            [`${NEON}/oauth2/continue`]: () => json({ message: "expired" }, 400),
        });
        const fallback = await visit("?sig=abc&neon_auth_session_verifier=v1", {
            cookie: "__Secure-neon-auth.session_challenge=chal",
        });
        expect([fallback?.status, fallback?.headers.get("location")]).toEqual([302, "/"]);
        expect(fallback?.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=fresh; Path=/; Secure; SameSite=Lax",
        ]);
    });

    it.each([
        ["null session", () => json(null)],
        ["401 session", () => json({}, 401)],
        ["network error", () => Promise.reject(new TypeError("down"))],
    ])("leaves the page alone on direct or verifier visit when get-session returns %s", async (_, impl) => {
        routeFetch({ [`${NEON}/get-session`]: impl });
        expect(await visit("")).toBeUndefined();
        expect(await visit("?neon_auth_session_verifier=bad", {})).toBeUndefined();
    });

    it("leaves the page alone for empty or rate-limited verifier", async () => {
        const mock = routeFetch({});
        expect(await visit("?neon_auth_session_verifier=", {})).toBeUndefined();
        expect(
            await visit("?neon_auth_session_verifier=v1", {}, makeEnv({ AUTH_LIMITER: limiter(false) })),
        ).toBeUndefined();
        expect(mock).not.toHaveBeenCalled();
    });

    it.each([
        ["401", () => json({}, 401)],
        ["network error", () => Promise.reject(new TypeError("down"))],
        ["non-JSON", () => new Response("<html>")],
        ["non-string url", () => json({ url: 42 })],
        ["missing url", () => json({})],
    ])("leaves the page alone when oauth2/continue answers %s", async (_, impl) => {
        routeFetch({ [NEON]: impl });
        expect(await visit("?sig=abc")).toBeUndefined();
    });
});
