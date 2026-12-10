import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../../../worker/env";
import { COOKIE, NEON, ORIGIN, json, limiter, makeEnv as baseEnv, post, routeFetch } from "../../support/worker";
import { APPS } from "../../fixtures/apps";

vi.mock("../../../src/apps", async () => ({ APPS: (await import("../../fixtures/apps")).APPS }));
const execute = vi.fn();
vi.mock("../../../worker/db/client", () => ({ db: () => ({ execute }) }));
const { eraseUrlFor, revokeApps, secretFor } = await import("../../../worker/revoke");

const makeEnv = (overrides: Record<string, unknown> = {}) => baseEnv({ DATABASE_URL: "postgres://db", ...overrides });
const revokedClients = () => {
    const query = execute.mock.calls[0][0] as { queryChunks: unknown[] };
    return query.queryChunks.filter(Array.isArray).find((chunk) => chunk.every((v) => typeof v === "string"));
};

const [alpha, , quiet] = APPS;
const SESSION = `${NEON}/get-session`;
const results = async (res: Response) => ((await res.json()) as { results: unknown[] }).results;
const warn = vi.spyOn(console, "warn");

beforeEach(() => {
    warn.mockImplementation(() => {});
    execute.mockResolvedValue({ rows: [] });
});
afterEach(() => {
    vi.unstubAllGlobals();
    warn.mockReset();
    execute.mockReset();
});

const ok = () => new Response(null, { status: 204 });
const session = () => json({ user: { id: "user-1", email: "a@b.c" } });
const revoke = (body: unknown = {}, env: Env = makeEnv()) => revokeApps(post("/api/account/revoke", body), env);
const urls = (mock: ReturnType<typeof routeFetch>) => mock.mock.calls.map(([u]) => String(u));

describe("secretFor", () => {
    it("reads ERASE_SECRET_<ID> in upper case, trimmed", () => {
        expect(secretFor(makeEnv({ ERASE_SECRET_ALPHA: " s " }), alpha as never)).toBe("s");
    });
    it("is undefined when unset", () => {
        expect(secretFor(makeEnv(), quiet as never)).toBeUndefined();
    });
});

describe("eraseUrlFor", () => {
    it("falls back to the app's registered URL", () => {
        expect(eraseUrlFor(makeEnv(), alpha as never)).toBe("https://alpha.test/erase");
    });
    it("prefers ERASE_URL_<ID>, trimmed and without trailing slashes", () => {
        expect(eraseUrlFor(makeEnv({ ERASE_URL_ALPHA: " https://x.test/e// " }), alpha as never)).toBe(
            "https://x.test/e",
        );
    });
    it("is undefined for an app that does not erase", () => {
        expect(eraseUrlFor(makeEnv(), quiet as never)).toBeUndefined();
    });
});

describe("revokeApps: gate", () => {
    it.each([
        ["missing", {}],
        ["cross-site", { origin: "https://evil.test" }],
    ])("answers 403 for a %s Origin before the limiter or Neon", async (_, headers) => {
        const mock = routeFetch({});
        const AUTH_LIMITER = limiter(true);
        const request = new Request(`${ORIGIN}/api/account/revoke`, {
            method: "POST",
            headers: { cookie: COOKIE, ...headers },
            body: "{}",
        });
        expect((await revokeApps(request, makeEnv({ AUTH_LIMITER }))).status).toBe(403);
        expect(mock).not.toHaveBeenCalled();
        expect(AUTH_LIMITER.limit).not.toHaveBeenCalled();
    });

    it("answers 429 from the general limiter, keyed by IP, before any lookup", async () => {
        const mock = routeFetch({});
        const AUTH_LIMITER = limiter(false);
        const request = post("/api/account/revoke", {}, { "cf-connecting-ip": "7.7.7.7" });
        expect((await revokeApps(request, makeEnv({ AUTH_LIMITER }))).status).toBe(429);
        expect(AUTH_LIMITER.limit).toHaveBeenCalledWith({ key: "7.7.7.7" });
        expect(mock).not.toHaveBeenCalled();
    });

    it.each([
        ["no cookie", () => json({}), { cookie: "theme=dark" }],
        ["a rejected session", () => json({}, 401), {}],
        ["a session without a user id", () => json({ user: {} }), {}],
    ])("answers 401 and tells no app with %s", async (_, answer, headers) => {
        const mock = routeFetch({ [SESSION]: answer });
        const res = await revokeApps(post("/api/account/revoke", {}, headers), makeEnv());
        expect(res.status).toBe(401);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(urls(mock).filter((u) => !u.startsWith(NEON))).toEqual([]);
        expect(warn).toHaveBeenCalledWith(expect.objectContaining({ event: "revoke_unauthenticated" }));
    });
});

describe("revokeApps: telling apps", () => {
    it("tells every erasing app with the shared secret, the user's id and the default reason", async () => {
        const mock = routeFetch({
            [SESSION]: session,
            "https://alpha.test/revoke": ok,
            "https://beta.test/revoke": ok,
        });
        const res = await revoke();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({
            results: [
                { app: "alpha", ok: true, status: 204 },
                { app: "beta", ok: true, status: 204 },
            ],
        });
        const calls = mock.mock.calls.filter(([u]) => String(u).endsWith("/revoke")) as unknown as [
            string,
            RequestInit,
        ][];
        expect(calls).toHaveLength(2);
        const [url, init] = calls[0];
        expect(String(url)).toBe("https://alpha.test/revoke");
        expect(init.method).toBe("POST");
        expect(init.headers).toEqual({ authorization: "Bearer alpha-secret", "content-type": "application/json" });
        expect(JSON.parse(init.body as string)).toEqual({ sub: "user-1", reason: "signed_out" });
        expect(String(calls[1][0])).toBe("https://beta.test/revoke");
        expect((calls[1][1].headers as Record<string, string>).authorization).toBe("Bearer beta-secret");
    });

    it.each([
        ["disconnected", "disconnected"],
        ["signed_out", "signed_out"],
        ["anything else", "signed_out"],
        [42, "signed_out"],
        [undefined, "signed_out"],
    ])("maps reason %j to %s", async (reason, expected) => {
        const mock = routeFetch({ [SESSION]: session, "https://alpha.test/revoke": ok });
        await revoke({ appId: "alpha", reason });
        const call = mock.mock.calls.find(([u]) => String(u).endsWith("/revoke"))!;
        expect(JSON.parse((call[1] as RequestInit).body as string).reason).toBe(expected);
    });

    it("treats a body that isn't JSON as no filter and the default reason", async () => {
        const mock = routeFetch({
            [SESSION]: session,
            "https://alpha.test/revoke": ok,
            "https://beta.test/revoke": ok,
        });
        const res = await revokeApps(post("/api/account/revoke", "nope"), makeEnv());
        expect(res.status).toBe(200);
        expect(urls(mock).filter((u) => u.endsWith("/revoke"))).toHaveLength(2);
    });

    it("tells only the named app when appId is given", async () => {
        const mock = routeFetch({ [SESSION]: session, "https://beta.test/revoke": ok });
        const res = await revoke({ appId: "beta" });
        expect(await results(res)).toEqual([{ app: "beta", ok: true, status: 204 }]);
        expect(urls(mock).some((u) => u.includes("alpha.test"))).toBe(false);
    });

    it.each([
        ["unknown", "nope"],
        ["non-erasing", "quiet"],
    ])("has nothing to tell for a %s appId and answers 200 with no results", async (_, appId) => {
        const mock = routeFetch({ [SESSION]: session });
        const res = await revoke({ appId });
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ results: [] });
        expect(urls(mock)).toEqual([SESSION]);
    });

    it("ignores a non-string appId and tells everyone", async () => {
        const mock = routeFetch({
            [SESSION]: session,
            "https://alpha.test/revoke": ok,
            "https://beta.test/revoke": ok,
        });
        await revoke({ appId: 7 });
        expect(urls(mock).filter((u) => u.endsWith("/revoke"))).toHaveLength(2);
    });
});

describe("revokeApps: failures", () => {
    it("answers 502 with each app's status when one refuses, still telling the rest", async () => {
        routeFetch({
            [SESSION]: session,
            "https://alpha.test/revoke": () => new Response(null, { status: 500 }),
            "https://beta.test/revoke": ok,
        });
        const res = await revoke();
        expect(res.status).toBe(502);
        expect(await results(res)).toEqual([
            { app: "alpha", ok: false, status: 500 },
            { app: "beta", ok: true, status: 204 },
        ]);
        expect(warn).toHaveBeenCalledWith(
            expect.objectContaining({ event: "revoke_failed", app: "alpha", status: 500 }),
        );
    });

    it("reports network_error when an app cannot be reached", async () => {
        routeFetch({
            [SESSION]: session,
            "https://alpha.test/revoke": () => Promise.reject(new TypeError("down")),
            "https://beta.test/revoke": ok,
        });
        const res = await revoke();
        expect(res.status).toBe(502);
        expect((await results(res))[0]).toEqual({ app: "alpha", ok: false, status: "network_error" });
        expect(warn).toHaveBeenCalledWith(expect.objectContaining({ event: "revoke_error", message: "down" }));
    });

    it("stringifies a non-Error rejection in the log", async () => {
        routeFetch({ [SESSION]: session, "https://alpha.test/revoke": () => Promise.reject("boom") });
        await revoke({ appId: "alpha" });
        expect(warn).toHaveBeenCalledWith(expect.objectContaining({ event: "revoke_error", message: "boom" }));
    });

    it("reports missing_config without calling the app when its secret is absent", async () => {
        const mock = routeFetch({ [SESSION]: session });
        const res = await revoke({ appId: "alpha" }, makeEnv({ ERASE_SECRET_ALPHA: undefined }));
        expect(res.status).toBe(502);
        expect(await results(res)).toEqual([{ app: "alpha", ok: false, status: "missing_config" }]);
        expect(urls(mock)).toEqual([SESSION]);
        expect(warn).toHaveBeenCalledWith({ event: "revoke_skipped", app: "alpha", hasUrl: true, hasSecret: false });
    });
});

describe("revokeApps: tokens at the issuer", () => {
    it("answers 503 without a database, before touching anything", async () => {
        const mock = routeFetch({});
        const res = await revoke({}, makeEnv({ DATABASE_URL: undefined }));
        expect(res.status).toBe(503);
        expect(mock).not.toHaveBeenCalled();
        expect(execute).not.toHaveBeenCalled();
    });

    it("ends only the named app's tokens on disconnect", async () => {
        routeFetch({ [SESSION]: session, "https://alpha.test/revoke": ok });
        await revoke({ appId: "alpha", reason: "disconnected" });
        expect(execute).toHaveBeenCalledTimes(1);
        expect(revokedClients()).toEqual(["a"]);
    });

    it("ends every registered app's tokens on sign-out", async () => {
        routeFetch({ [SESSION]: session, "https://alpha.test/revoke": ok, "https://beta.test/revoke": ok });
        await revoke();
        expect(revokedClients()).toEqual(["a", "b", "q"]);
    });

    it("ends an unregistered app's tokens under its client ID", async () => {
        routeFetch({ [SESSION]: session });
        const res = await revoke({ appId: "stray-client" });
        expect(res.status).toBe(200);
        expect(revokedClients()).toEqual(["stray-client"]);
    });

    it("answers 502 when the issuer can't end the tokens, even if every app confirmed", async () => {
        execute.mockRejectedValue(new Error("db down"));
        routeFetch({ [SESSION]: session, "https://alpha.test/revoke": ok });
        const res = await revoke({ appId: "alpha" });
        expect(res.status).toBe(502);
        expect(await results(res)).toEqual([{ app: "alpha", ok: true, status: 204 }]);
        expect(warn).toHaveBeenCalledWith({ event: "revoke_tokens_error", message: "db down" });
    });
});

describe("revoke URL", () => {
    const hit = async (env: Env) => {
        const mock = routeFetch({ [SESSION]: session, "https://": ok });
        await revoke({ appId: "alpha" }, env);
        return urls(mock).filter((u) => u !== SESSION);
    };

    it("is the erase URL with /erase swapped for /revoke", async () => {
        expect(await hit(makeEnv())).toEqual(["https://alpha.test/revoke"]);
    });
    it("is taken from REVOKE_URL_<ID> when set, trimmed and without trailing slashes", async () => {
        expect(await hit(makeEnv({ REVOKE_URL_ALPHA: " https://r.test/x/ " }))).toEqual(["https://r.test/x"]);
    });
    it("follows an ERASE_URL_<ID> override", async () => {
        expect(await hit(makeEnv({ ERASE_URL_ALPHA: "https://e.test/api/erase/" }))).toEqual([
            "https://e.test/api/revoke",
        ]);
    });
    it("is missing when the erase URL doesn't end in /erase and nothing else is set", async () => {
        expect(await hit(makeEnv({ ERASE_URL_ALPHA: "https://e.test/forget" }))).toEqual([]);
        expect(warn).toHaveBeenCalledWith(expect.objectContaining({ event: "revoke_skipped", hasUrl: false }));
    });
});
