import { afterEach, describe, expect, it, vi } from "vitest";
import { NEON, json, makeEnv, ok204, post, routeFetch } from "../../support/worker";

vi.mock("../../../worker/db/client", () => ({ db: () => ({ execute: async () => ({ rows: [] }) }) }));
const { default: worker } = await import("../../../worker/index");

const USER_ID = "11111111-1111-4111-8111-111111111111";
const CADENCE_REVOKE = "http://localhost:8787/api/v1/mistwood/revoke";
const env = makeEnv({
    ERASE_SECRET_CADENCE: "shared-secret",
    ERASE_URL_CADENCE: "http://localhost:8787/api/v1/mistwood/erase",
    DATABASE_URL: "postgres://db",
});

afterEach(() => vi.unstubAllGlobals());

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
