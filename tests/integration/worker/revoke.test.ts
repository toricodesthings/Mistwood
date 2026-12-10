import { afterEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../../../worker/env";

vi.mock("../../../worker/db/client", () => ({ db: () => ({ execute: async () => ({ rows: [] }) }) }));
const { default: worker } = await import("../../../worker/index");

const USER_ID = "11111111-1111-4111-8111-111111111111";

const env = {
    NEON_AUTH_BASE_URL: "https://auth.example.test",
    ERASE_SECRET_CADENCE: "shared-secret",
    ERASE_URL_CADENCE: "http://localhost:8787/api/v1/mistwood/erase",
    DATABASE_URL: "postgres://db",
    ASSETS: { fetch: async () => new Response("asset") },
} as unknown as Env;

afterEach(() => vi.restoreAllMocks());

describe("POST /api/account/revoke", () => {
    it("rejects cross-site or missing Origin requests with 403", async () => {
        const fetchMock = vi.spyOn(globalThis, "fetch");
        const missing = await worker.fetch(
            new Request("http://localhost:5173/api/account/revoke", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ reason: "signed_out" }),
            }),
            env,
        );
        const crossSite = await worker.fetch(
            new Request("http://localhost:5173/api/account/revoke", {
                method: "POST",
                headers: { origin: "https://evil.example", "content-type": "application/json" },
                body: JSON.stringify({ reason: "signed_out" }),
            }),
            env,
        );
        expect(missing.status).toBe(403);
        expect(crossSite.status).toBe(403);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("returns 429 when rate limited", async () => {
        const fetchMock = vi.spyOn(globalThis, "fetch");
        const limitedEnv = {
            ...env,
            AUTH_LIMITER: { limit: vi.fn().mockResolvedValue({ success: false }) },
        } as unknown as Env;
        const res = await worker.fetch(
            new Request("http://localhost:5173/api/account/revoke", {
                method: "POST",
                headers: { origin: "http://localhost:5173", "content-type": "application/json" },
                body: JSON.stringify({ reason: "signed_out" }),
            }),
            limitedEnv,
        );
        expect(res.status).toBe(429);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("returns 401 when the caller has no Mistwood session", async () => {
        vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("null", { status: 200 }));
        const res = await worker.fetch(
            new Request("http://localhost:5173/api/account/revoke", {
                method: "POST",
                headers: { origin: "http://localhost:5173", "content-type": "application/json" },
                body: JSON.stringify({ reason: "signed_out" }),
            }),
            env,
        );
        expect(res.status).toBe(401);
    });

    it("notifies Cadence's /revoke endpoint with the shared secret and reason", async () => {
        const fetchMock = vi
            .spyOn(globalThis, "fetch")
            .mockResolvedValueOnce(Response.json({ user: { id: USER_ID } }))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));

        const res = await worker.fetch(
            new Request("http://localhost:5173/api/account/revoke", {
                method: "POST",
                headers: {
                    origin: "http://localhost:5173",
                    "content-type": "application/json",
                    cookie: "__Secure-neon-auth.session_token=abc",
                },
                body: JSON.stringify({ appId: "cadence", reason: "disconnected" }),
            }),
            env,
        );

        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.json()).toEqual({ results: [{ app: "cadence", ok: true, status: 204 }] });
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(fetchMock).toHaveBeenLastCalledWith(
            "http://localhost:8787/api/v1/mistwood/revoke",
            expect.objectContaining({
                method: "POST",
                headers: { authorization: "Bearer shared-secret", "content-type": "application/json" },
                body: JSON.stringify({ sub: USER_ID, reason: "disconnected" }),
            }),
        );
    });

    it("answers 502 when an app doesn't confirm, so the page keeps it connected", async () => {
        vi.spyOn(globalThis, "fetch")
            .mockResolvedValueOnce(Response.json({ user: { id: USER_ID } }))
            .mockResolvedValueOnce(new Response(null, { status: 500 }));
        const res = await worker.fetch(
            new Request("http://localhost:5173/api/account/revoke", {
                method: "POST",
                headers: {
                    origin: "http://localhost:5173",
                    "content-type": "application/json",
                    cookie: "__Secure-neon-auth.session_token=abc",
                },
                body: JSON.stringify({ appId: "cadence", reason: "disconnected" }),
            }),
            env,
        );
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ results: [{ app: "cadence", ok: false, status: 500 }] });
    });
});
