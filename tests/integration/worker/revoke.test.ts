import { afterEach, describe, expect, it, vi } from "vitest";
import { APPS } from "../../../src/apps";
import worker from "../../../worker/index";
import {
    DATABASE,
    DATABASE_URL,
    NEON,
    dbResult,
    json,
    makeEnv,
    ok204,
    post,
    requestUrl,
    routeFetch,
} from "../../support/worker";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const CADENCE_REVOKE = "http://localhost:8787/api/v1/mistwood/revoke";
const env = makeEnv({
    ERASE_SECRET_CADENCE: "shared-secret",
    ERASE_URL_CADENCE: "http://localhost:8787/api/v1/mistwood/erase",
    DATABASE_URL,
    DEV_MODE: "on",
});
const OWN = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const session = () => json({ user: { id: USER_ID }, session: { id: OWN } });
const signedIn = (database: () => Response = dbResult) =>
    routeFetch({ [`${NEON}/get-session`]: session, [DATABASE]: database });
const signOutDevice = (body: object) =>
    worker.fetch(post("/api/account/revoke", { reason: "signed_out", ...body }), env);
const queries = (mock: ReturnType<typeof routeFetch>) =>
    mock.mock.calls
        .filter(([url]) => requestUrl(url) === DATABASE)
        .map(([, init]) => JSON.parse(init!.body as string) as { query: string; params: string[] });

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("POST /api/account/revoke", () => {
    it("notifies Cadence's /revoke endpoint with the shared secret and reason", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: session,
            [DATABASE]: () => dbResult(),
            [CADENCE_REVOKE]: ok204,
        });
        const res = await worker.fetch(post("/api/account/revoke", { appId: "cadence", reason: "disconnected" }), env);
        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.json()).toEqual({ results: [{ app: "cadence", ok: true, status: 204 }] });
        expect(mock).toHaveBeenCalledWith(
            CADENCE_REVOKE,
            expect.objectContaining({
                method: "POST",
                headers: { authorization: "Bearer shared-secret", "content-type": "application/json" },
                body: JSON.stringify({ sub: USER_ID, reason: "disconnected" }),
            }),
        );
    });
});

describe("POST /api/account/revoke: disconnecting an app", () => {
    const clientsOf = (id: string) => APPS.find((app) => app.id === id)!.clientIds;

    it.each([
        ["an app with one client", { appId: "check" }, clientsOf("check")],
        ["an app with several", { appId: "cadence" }, clientsOf("cadence")],
        ["an app outside the registry, by its client ID", { appId: "stray-client" }, ["stray-client"]],
        ["every registered app when none is named", {}, APPS.flatMap((app) => app.clientIds)],
    ])("ends the tokens of %s", async (_, body, clientIds) => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: session,
            [DATABASE]: () => dbResult(),
            [CADENCE_REVOKE]: ok204,
        });
        const res = await worker.fetch(post("/api/account/revoke", { reason: "disconnected", ...body }), env);
        expect(res.status).toBe(200);
        expect(queries(mock)).toEqual([
            {
                query: "select public.revoke_oauth_tokens($1::uuid, $2::text[])",
                params: [USER_ID, `{${clientIds.map((id) => `"${id}"`).join(",")}}`],
            },
        ]);
    });
});

describe("POST /api/account/revoke: signing out a device", () => {
    it.each([
        ["the caller's own session by default", {}, OWN],
        ["the chosen session", { sessionId: OTHER }, OTHER],
    ])("ends the tokens of %s and tells no app", async (_, body, expected) => {
        const mock = signedIn();
        expect((await signOutDevice(body)).status).toBe(200);
        expect(queries(mock)).toEqual([
            { query: "select public.revoke_session_tokens($1::uuid, $2::uuid)", params: [USER_ID, expected] },
        ]);
        expect(mock).toHaveBeenCalledTimes(2);
    });

    it.each([["not-a-uuid"], [7], [null]])("answers 400 for the session ID %j", async (sessionId) => {
        const mock = signedIn();
        expect((await signOutDevice({ sessionId })).status).toBe(400);
        expect(queries(mock)).toEqual([]);
    });

    it("answers 502 when the database fails, and logs no user ID", async () => {
        signedIn(() => json({ message: `bad value ${USER_ID}` }, 400));
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        expect((await signOutDevice({})).status).toBe(502);
        expect(warn).toHaveBeenCalledWith({ event: "revoke_tokens_error" });
    });

    it("answers 413 for an oversized body", async () => {
        signedIn();
        expect((await signOutDevice({ sessionId: "x".repeat(2_000) })).status).toBe(413);
    });
});
