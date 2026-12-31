import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteAccount } from "../../../worker/delete";
import type { Env } from "../../../worker/env";
import {
    COOKIE,
    NEON,
    ORIGIN,
    json,
    limiter,
    makeEnv,
    ok204,
    post,
    requestUrl,
    routeFetch,
    urls,
} from "../../support/worker";

vi.mock("../../../src/apps", async () => ({ APPS: (await import("../../fixtures/apps")).APPS }));
afterEach(() => vi.unstubAllGlobals());

const SESSION = `${NEON}/get-session`;
const OTP = `${NEON}/email-otp/check-verification-otp`;
const ALPHA = "https://alpha.test/erase";
const BETA = "https://beta.test/erase";
const NEON_DELETE = "https://console.neon.tech/api/v2/projects/proj/branches/br/auth/users/user-1";

const happy = (over: Record<string, () => Response | Promise<Response>> = {}) =>
    routeFetch({
        [SESSION]: () => json({ user: { id: "user-1", email: "a@b.c" } }),
        [OTP]: () => json({ success: true }),
        [ALPHA]: ok204,
        [BETA]: ok204,
        [NEON_DELETE]: ok204,
        ...over,
    });
const run = (env: Env = makeEnv(), request = post("/api/account/delete", { otp: "123456" })) =>
    deleteAccount(request, env);

describe("deleteAccount: preconditions", () => {
    it.each(["NEON_API_KEY", "NEON_PROJECT_ID", "NEON_BRANCH_ID"] as const)(
        "answers 503 before anything else when %s is missing",
        async (name) => {
            const mock = happy();
            const AUTH_SENSITIVE_LIMITER = limiter(true);
            expect((await run(makeEnv({ [name]: undefined, AUTH_SENSITIVE_LIMITER }))).status).toBe(503);
            expect(mock).not.toHaveBeenCalled();
            expect(AUTH_SENSITIVE_LIMITER.limit).not.toHaveBeenCalled();
        },
    );

    it.each([
        ["missing", {}],
        ["cross-site", { origin: "https://evil.test" }],
    ])("answers 403 for a %s Origin before the limiter or Neon", async (_, headers) => {
        const mock = happy();
        const AUTH_SENSITIVE_LIMITER = limiter(true);
        const req = new Request(`${ORIGIN}/api/account/delete`, {
            method: "POST",
            headers: { cookie: COOKIE, ...headers },
            body: '{"otp":"1"}',
        });
        expect((await run(makeEnv({ AUTH_SENSITIVE_LIMITER }), req)).status).toBe(403);
        expect(mock).not.toHaveBeenCalled();
        expect(AUTH_SENSITIVE_LIMITER.limit).not.toHaveBeenCalled();
    });

    it("answers 429 from the sensitive limiter, keyed by IP, before any lookup", async () => {
        const mock = happy();
        const AUTH_SENSITIVE_LIMITER = limiter(false);
        expect(
            (
                await run(
                    makeEnv({ AUTH_SENSITIVE_LIMITER }),
                    post("/api/account/delete", { otp: "1" }, { "cf-connecting-ip": "7.7.7.7" }),
                )
            ).status,
        ).toBe(429);
        expect(AUTH_SENSITIVE_LIMITER.limit).toHaveBeenCalledWith({ key: "7.7.7.7" });
        expect(mock).not.toHaveBeenCalled();
    });

    it("answers 401 without calling Neon when no session cookie is sent", async () => {
        const mock = happy();
        expect((await run(makeEnv(), post("/api/account/delete", { otp: "1" }, { cookie: "theme=dark" }))).status).toBe(
            401,
        );
        expect(mock).not.toHaveBeenCalled();
    });

    it.each([
        ["Neon rejects the session", () => json({}, 401)],
        ["the session has no user", () => json(null)],
        ["the user has no email", () => json({ user: { id: "user-1" } })],
        ["the user has no id", () => json({ user: { email: "a@b.c" } })],
        ["Neon is unreachable", () => Promise.reject(new TypeError("down"))],
    ])("answers 401 when %s", async (_, session) => {
        const mock = happy({ [SESSION]: session });
        expect((await run()).status).toBe(401);
        expect(urls(mock)).toEqual([SESSION]);
    });
});

describe("deleteAccount: fresh code", () => {
    it.each([
        ["a missing otp", {}],
        ["a numeric otp", { otp: 123456 }],
        ["a null otp", { otp: null }],
        ["a body that isn't JSON", "nope"],
        ["no body", undefined],
    ])("answers 403 for %s without asking Neon to check it", async (_, body) => {
        const mock = happy();
        expect((await run(makeEnv(), post("/api/account/delete", body))).status).toBe(403);
        expect(urls(mock)).toEqual([SESSION]);
    });

    it("answers 413 for an oversized body without asking Neon to check it", async () => {
        const mock = happy();
        expect((await run(makeEnv(), post("/api/account/delete", { otp: "1".repeat(2_000) }))).status).toBe(413);
        expect(urls(mock)).toEqual([SESSION]);
    });

    it.each([
        ["Neon says no", () => json({ success: false })],
        ["success is not literally true", () => json({ success: "true" })],
        ["the check errors", () => json({}, 400)],
        ["the answer isn't JSON", () => new Response("<html>")],
        ["the check is unreachable", () => Promise.reject(new TypeError("down"))],
    ])("answers 403 and erases nothing when %s", async (_, check) => {
        const mock = happy({ [OTP]: check });
        expect((await run()).status).toBe(403);
        expect(urls(mock)).toEqual([SESSION, OTP]);
    });

    it("checks the code against the session's own email as a sign-in code", async () => {
        const mock = happy();
        await run();
        const init = mock.mock.calls.find(([u]) => requestUrl(u) === OTP)![1] as RequestInit;
        expect(init.method).toBe("POST");
        expect(JSON.parse(init.body as string)).toEqual({ email: "a@b.c", type: "sign-in", otp: "123456" });
    });
});

describe("deleteAccount: erasing apps", () => {
    it("erases only apps that have an erase URL, each with its own trimmed secret and the user's id", async () => {
        const mock = happy();
        await run(makeEnv({ ERASE_SECRET_ALPHA: " alpha-secret\n" }));
        const erased = mock.mock.calls.filter(([u]) => [ALPHA, BETA].includes(requestUrl(u))) as unknown as [
            string,
            RequestInit,
        ][];
        expect(erased).toHaveLength(2);
        for (const [url, init] of erased) {
            expect((init.headers as Record<string, string>).authorization).toBe(
                `Bearer ${String(url) === ALPHA ? "alpha-secret" : "beta-secret"}`,
            );
            expect(init.body).toBe(JSON.stringify({ sub: "user-1" }));
            expect(init.redirect).toBe("manual");
        }
        expect(urls(mock).some((u) => u.includes("quiet.test"))).toBe(false);
    });

    it.each([
        ["answers non-2xx", () => new Response(null, { status: 500 })],
        ["is unreachable", () => Promise.reject(new TypeError("down"))],
    ])("answers 502 naming the app that %s and keeps the identity", async (_, beta) => {
        const mock = happy({ [BETA]: beta });
        const res = await run();
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ failed: ["Beta"] });
        expect(urls(mock)).not.toContain(NEON_DELETE);
    });

    it("names every failing app, still contacting the others", async () => {
        const mock = happy({
            [ALPHA]: () => new Response(null, { status: 500 }),
            [BETA]: () => new Response(null, { status: 503 }),
        });
        expect(await (await run()).json()).toEqual({ failed: ["Alpha", "Beta"] });
        expect(urls(mock)).toEqual(expect.arrayContaining([ALPHA, BETA]));
    });

    it.each([
        ["no secret", { ERASE_SECRET_ALPHA: undefined }],
        ["a blank secret", { ERASE_SECRET_ALPHA: "   " }],
    ])("counts an app with %s as failed without calling it", async (_, over) => {
        const mock = happy();
        expect(await (await run(makeEnv(over))).json()).toEqual({ failed: ["Alpha"] });
        expect(urls(mock)).not.toContain(ALPHA);
    });

    it("never sends an app's secret over plain http outside dev", async () => {
        const mock = happy();
        const res = await run(makeEnv({ ERASE_URL_ALPHA: "http://alpha.test/erase" }));
        expect(await res.json()).toEqual({ failed: ["Alpha"] });
        expect(urls(mock).filter((url) => url.startsWith("http:"))).toEqual([]);
    });

    it("honours ERASE_URL_<ID>, trimmed and without trailing slashes", async () => {
        const mock = happy({ "https://erase.alpha.test/v1": ok204 });
        await run(makeEnv({ ERASE_URL_ALPHA: " https://erase.alpha.test/v1/// " }));
        expect(urls(mock)).toContain("https://erase.alpha.test/v1");
        expect(urls(mock)).not.toContain(ALPHA);
    });
});

describe("deleteAccount: forgetting the person", () => {
    it("deletes the Neon user with the API key, runs in order, and expires only Neon cookies", async () => {
        const mock = happy();
        const req = post(
            "/api/account/delete",
            { otp: "123456" },
            { cookie: `${COOKIE}; __Secure-neon-auth.session_data=d; theme=dark` },
        );
        const res = await run(makeEnv(), req);
        expect(res.status).toBe(204);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(res.headers.getSetCookie()).toEqual([
            "__Secure-neon-auth.session_token=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax",
            "__Secure-neon-auth.session_data=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax",
        ]);
        const order = urls(mock);
        expect([order[0], order[1], order.at(-1)]).toEqual([SESSION, OTP, NEON_DELETE]);
        const init = mock.mock.calls.find(([u]) => requestUrl(u) === NEON_DELETE)![1] as RequestInit;
        expect(init.method).toBe("DELETE");
        expect((init.headers as Record<string, string>).authorization).toBe("Bearer neon-key");
    });

    it("encodes project, branch and user ids into the Neon URL", async () => {
        const mock = routeFetch({
            [SESSION]: () => json({ user: { id: "u/../x", email: "a@b.c" } }),
            [OTP]: () => json({ success: true }),
            "https://alpha.test": ok204,
            "https://beta.test": ok204,
            "https://console.neon.tech": ok204,
        });
        await run(makeEnv({ NEON_PROJECT_ID: "p/1", NEON_BRANCH_ID: "b?2" }));
        expect(urls(mock).at(-1)).toBe(
            "https://console.neon.tech/api/v2/projects/p%2F1/branches/b%3F2/auth/users/u%2F..%2Fx",
        );
    });

    it("treats a user that is already gone (404) as success", async () => {
        happy({ [NEON_DELETE]: () => new Response(null, { status: 404 }) });
        expect((await run()).status).toBe(204);
    });

    it.each([
        ["server error", () => new Response(null, { status: 500 })],
        ["network error", () => Promise.reject(new TypeError("down"))],
    ])("answers 502 with nothing named on a Neon %s so the person can retry", async (_, neon) => {
        happy({ [NEON_DELETE]: neon });
        const res = await run();
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ failed: [] });
        expect(res.headers.getSetCookie()).toEqual([]);
    });
});
