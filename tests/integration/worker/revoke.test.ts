import { afterEach, describe, expect, it, vi } from "vitest";
import { NEON, json, makeEnv, ok204, post, routeFetch } from "../../support/worker";

const execute = vi.fn(async (_query: unknown) => ({ rows: [] }));
vi.mock("../../../worker/db/client", () => ({ db: () => ({ execute }) }));
const { default: worker } = await import("../../../worker/index");

const USER_ID = "11111111-1111-4111-8111-111111111111";
const CADENCE_REVOKE = "http://localhost:8787/api/v1/mistwood/revoke";
const env = makeEnv({
    ERASE_SECRET_CADENCE: "shared-secret",
    ERASE_URL_CADENCE: "http://localhost:8787/api/v1/mistwood/erase",
    DATABASE_URL: "postgres://db",
    DEV_MODE: "on",
});
const OWN = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const signedIn = () =>
    routeFetch({ [`${NEON}/get-session`]: () => json({ user: { id: USER_ID }, session: { id: OWN } }) });
const signOutDevice = (body: object) =>
    worker.fetch(post("/api/account/revoke", { reason: "signed_out", ...body }), env);
const queried = () => JSON.stringify(execute.mock.calls[0]?.[0]);

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    execute.mockClear();
});

describe("POST /api/account/revoke", () => {
    it("notifies Cadence's /revoke endpoint with the shared secret and reason", async () => {
        const mock = routeFetch({
            [`${NEON}/get-session`]: () => json({ user: { id: USER_ID } }),
            [CADENCE_REVOKE]: ok204,
        });
        const res = await worker.fetch(post("/api/account/revoke", { appId: "cadence", reason: "disconnected" }), env);
        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.json()).toEqual({ results: [{ app: "cadence", ok: true, status: 204 }] });
        expect(mock).toHaveBeenLastCalledWith(
            CADENCE_REVOKE,
            expect.objectContaining({
                method: "POST",
                headers: { authorization: "Bearer shared-secret", "content-type": "application/json" },
                body: JSON.stringify({ sub: USER_ID, reason: "disconnected" }),
            }),
        );
    });

    it("answers 502 when an app doesn't confirm, so the page keeps it connected", async () => {
        routeFetch({
            [`${NEON}/get-session`]: () => json({ user: { id: USER_ID } }),
            [CADENCE_REVOKE]: () => new Response(null, { status: 500 }),
        });
        const res = await worker.fetch(post("/api/account/revoke", { appId: "cadence", reason: "disconnected" }), env);
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ results: [{ app: "cadence", ok: false, status: 500 }] });
    });
});

describe("POST /api/account/revoke: signing out a device", () => {
    it.each([
        ["the caller's own session by default", {}, OWN],
        ["the chosen session", { sessionId: OTHER }, OTHER],
    ])("ends the tokens of %s and tells no app", async (_, body, expected) => {
        const mock = signedIn();
        expect((await signOutDevice(body)).status).toBe(200);
        expect(queried()).toContain("revoke_session_tokens");
        expect(queried()).toContain(expected);
        expect(mock).toHaveBeenCalledTimes(1);
    });

    it.each([["not-a-uuid"], [7], [null]])("answers 400 for the session ID %j", async (sessionId) => {
        signedIn();
        expect((await signOutDevice({ sessionId })).status).toBe(400);
        expect(execute).not.toHaveBeenCalled();
    });

    it("answers 502 when the database fails, and logs no user ID", async () => {
        signedIn();
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        execute.mockRejectedValueOnce(new Error(`Failed query: x params: ${USER_ID}`));
        expect((await signOutDevice({})).status).toBe(502);
        expect(warn).toHaveBeenCalledWith({ event: "revoke_tokens_error" });
    });

    it("answers 413 for an oversized body", async () => {
        signedIn();
        expect((await signOutDevice({ sessionId: "x".repeat(2_000) })).status).toBe(413);
    });
});
