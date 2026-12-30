import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../../../worker/env";
import {
    COOKIE,
    NEON,
    ORIGIN,
    json,
    limiter,
    makeEnv as baseEnv,
    ok204,
    post,
    requestUrl,
    routeFetch,
    urls,
} from "../../support/worker";
import { APPS } from "../../fixtures/apps";

vi.mock("../../../src/apps", async () => ({ APPS: (await import("../../fixtures/apps")).APPS }));
const execute = vi.fn();
vi.mock("../../../worker/db/client", () => ({ db: () => ({ execute }) }));
const { eraseUrlFor, revokeApps, secretFor } = await import("../../../worker/revoke");

const makeEnv = (over: Record<string, unknown> = {}) => baseEnv({ DATABASE_URL: "postgres://db", ...over });
const revokedClients = () =>
    (execute.mock.calls[0][0] as { queryChunks: unknown[] }).queryChunks
        .filter(Array.isArray)
        .find((chunk) => chunk.every((v) => typeof v === "string"));

const [alpha, , quiet] = APPS;
const SESSION = `${NEON}/get-session`;
const results = async (res: Response) => ((await res.json()) as { results: unknown[] }).results;
const warn = vi.spyOn(console, "warn");
const session = () => json({ user: { id: "user-1", email: "a@b.c" } });
const DISCONNECT = { reason: "disconnected" };
const revoke = (body: unknown = DISCONNECT, env: Env = makeEnv()) => revokeApps(post("/api/account/revoke", body), env);
const bothApps = () =>
    routeFetch({ [SESSION]: session, "https://alpha.test/revoke": ok204, "https://beta.test/revoke": ok204 });

beforeEach(() => {
    warn.mockImplementation(() => {});
    execute.mockResolvedValue({ rows: [] });
});
afterEach(() => {
    vi.unstubAllGlobals();
    warn.mockReset();
    execute.mockReset();
});

describe("secretFor & eraseUrlFor", () => {
    it("reads trimmed ERASE_SECRET_<ID> and returns undefined when unset", () => {
        expect(secretFor(makeEnv({ ERASE_SECRET_ALPHA: " s " }), alpha as never)).toBe("s");
        expect(secretFor(makeEnv(), quiet as never)).toBeUndefined();
    });

    it("resolves registered URL, trimmed ERASE_URL_<ID> override, or undefined for non-erasing apps", () => {
        expect(eraseUrlFor(makeEnv(), alpha as never)).toBe("https://alpha.test/erase");
        expect(eraseUrlFor(makeEnv({ ERASE_URL_ALPHA: " https://x.test/e// " }), alpha as never)).toBe(
            "https://x.test/e",
        );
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
        const req = new Request(`${ORIGIN}/api/account/revoke`, {
            method: "POST",
            headers: { cookie: COOKIE, ...headers },
            body: "{}",
        });
        expect((await revokeApps(req, makeEnv({ AUTH_LIMITER }))).status).toBe(403);
        expect(mock).not.toHaveBeenCalled();
        expect(AUTH_LIMITER.limit).not.toHaveBeenCalled();
    });

    it("answers 429 from the general limiter, keyed by IP, before any lookup", async () => {
        const mock = routeFetch({});
        const AUTH_LIMITER = limiter(false);
        expect(
            (
                await revokeApps(
                    post("/api/account/revoke", {}, { "cf-connecting-ip": "7.7.7.7" }),
                    makeEnv({ AUTH_LIMITER }),
                )
            ).status,
        ).toBe(429);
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

describe("revokeApps: session lookup failures", () => {
    it.each([500, 429])("answers 502, not 401, when the issuer answers %i", async (status) => {
        routeFetch({ [SESSION]: () => json({}, status) });
        expect((await revoke()).status).toBe(502);
    });
});

describe("revokeApps: unreadable session", () => {
    it("answers 502, not 401, when the issuer's 200 isn't JSON", async () => {
        routeFetch({ [SESSION]: () => new Response("<html>") });
        expect((await revoke()).status).toBe(502);
    });
});

describe("revokeApps: telling apps", () => {
    it("tells every erasing app with the shared secret, the user's id and the reason", async () => {
        const mock = bothApps();
        const res = await revoke();
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({
            results: [
                { app: "alpha", ok: true, status: 204 },
                { app: "beta", ok: true, status: 204 },
            ],
        });
        const calls = mock.mock.calls.filter(([u]) => requestUrl(u).endsWith("/revoke")) as unknown as [
            string,
            RequestInit,
        ][];
        expect(calls).toHaveLength(2);
        expect(String(calls[0][0])).toBe("https://alpha.test/revoke");
        expect(calls[0][1].method).toBe("POST");
        expect(calls[0][1].headers).toEqual({
            authorization: "Bearer alpha-secret",
            "content-type": "application/json",
        });
        expect(JSON.parse(calls[0][1].body as string)).toEqual({ sub: "user-1", reason: "disconnected" });
        expect(String(calls[1][0])).toBe("https://beta.test/revoke");
        expect((calls[1][1].headers as Record<string, string>).authorization).toBe("Bearer beta-secret");
    });

    it.each([[{ ...DISCONNECT, appId: 7 }], [DISCONNECT]])("tells every erasing app for %j", async (body) => {
        const mock = bothApps();
        expect((await revoke(body)).status).toBe(200);
        expect(urls(mock).filter((u) => u.endsWith("/revoke"))).toHaveLength(2);
    });

    it("tells only the named app when appId is given", async () => {
        const mock = routeFetch({ [SESSION]: session, "https://beta.test/revoke": ok204 });
        expect(await results(await revoke({ ...DISCONNECT, appId: "beta" }))).toEqual([
            { app: "beta", ok: true, status: 204 },
        ]);
        expect(urls(mock).some((u) => u.includes("alpha.test"))).toBe(false);
    });

    it.each([
        ["unknown", "nope"],
        ["non-erasing", "quiet"],
    ])("has nothing to tell for a %s appId and answers 200 with no results", async (_, appId) => {
        const mock = routeFetch({ [SESSION]: session });
        const res = await revoke({ ...DISCONNECT, appId });
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ results: [] });
        expect(urls(mock)).toEqual([SESSION]);
    });
});

describe("revokeApps: failures", () => {
    it("answers 502 with each app's status when one refuses, still telling the rest", async () => {
        routeFetch({
            [SESSION]: session,
            "https://alpha.test/revoke": () => new Response(null, { status: 500 }),
            "https://beta.test/revoke": ok204,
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

    it.each([
        ["Error rejection", new TypeError("down"), "down"],
        ["non-Error rejection", "boom", "boom"],
    ])("reports network_error and logs %s", async (_, err, message) => {
        routeFetch({
            [SESSION]: session,
            "https://alpha.test/revoke": () => Promise.reject(err),
            "https://beta.test/revoke": ok204,
        });
        const res = await revoke();
        expect(res.status).toBe(502);
        expect((await results(res))[0]).toEqual({ app: "alpha", ok: false, status: "network_error" });
        expect(warn).toHaveBeenCalledWith(expect.objectContaining({ event: "revoke_error", message }));
    });

    it("reports missing_config without calling the app when its secret is absent", async () => {
        const mock = routeFetch({ [SESSION]: session });
        const res = await revoke({ ...DISCONNECT, appId: "alpha" }, makeEnv({ ERASE_SECRET_ALPHA: undefined }));
        expect(res.status).toBe(502);
        expect(await results(res)).toEqual([{ app: "alpha", ok: false, status: "missing_config" }]);
        expect(urls(mock)).toEqual([SESSION]);
        expect(warn).toHaveBeenCalledWith({ event: "revoke_skipped", app: "alpha", hasUrl: true, hasSecret: false });
    });
});

describe("revokeApps: tokens at the issuer", () => {
    it("answers 503 without a database, before touching anything", async () => {
        const mock = routeFetch({});
        expect((await revoke({}, makeEnv({ DATABASE_URL: undefined }))).status).toBe(503);
        expect(mock).not.toHaveBeenCalled();
        expect(execute).not.toHaveBeenCalled();
    });

    it.each([
        ["named app on disconnect", { appId: "alpha", reason: "disconnected" }, ["a"]],
        ["every registered app without an appId", DISCONNECT, ["a", "b", "q"]],
        ["unregistered app under its client ID", { ...DISCONNECT, appId: "stray-client" }, ["stray-client"]],
    ])("ends tokens for %s", async (_, body, expected) => {
        bothApps();
        expect((await revoke(body)).status).toBe(200);
        expect(revokedClients()).toEqual(expected);
    });

    it("answers 502 when the issuer can't end the tokens, even if every app confirmed", async () => {
        execute.mockRejectedValue(new Error("db down"));
        routeFetch({ [SESSION]: session, "https://alpha.test/revoke": ok204 });
        const res = await revoke({ ...DISCONNECT, appId: "alpha" });
        expect(res.status).toBe(502);
        expect(await results(res)).toEqual([{ app: "alpha", ok: true, status: 204 }]);
        expect(warn).toHaveBeenCalledWith({ event: "revoke_tokens_error" });
    });
});

describe("revoke URL", () => {
    const hit = async (over: Record<string, unknown> = {}) => {
        const mock = routeFetch({ [SESSION]: session, "https://": ok204 });
        await revoke({ ...DISCONNECT, appId: "alpha" }, makeEnv(over));
        return urls(mock).filter((u) => u !== SESSION);
    };

    it.each([
        ["erase URL swapped for /revoke", {}, ["https://alpha.test/revoke"]],
        ["trimmed REVOKE_URL_<ID>", { REVOKE_URL_ALPHA: " https://r.test/x/ " }, ["https://r.test/x"]],
        ["ERASE_URL_<ID> override", { ERASE_URL_ALPHA: "https://e.test/api/erase/" }, ["https://e.test/api/revoke"]],
        ["missing when erase URL lacks /erase", { ERASE_URL_ALPHA: "https://e.test/forget" }, []],
    ])("resolves %s", async (_, over, expected) => {
        expect(await hit(over)).toEqual(expected);
    });
});
