import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE, NEON, ORIGIN, json, makeEnv, routeFetch } from "../../support/worker";

const sql = vi.fn();
vi.mock("../../../worker/db/client", () => ({
    db: () => ({
        insert: () => ({ values: () => ({ onConflictDoUpdate: () => ({ returning: sql }) }) }),
        select: () => ({ from: () => ({ where: sql }) }),
    }),
}));
const { default: worker } = await import("../../../worker/index");

const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20]);
const env = makeEnv({ DATABASE_URL: "postgres://db" });

afterEach(() => {
    vi.restoreAllMocks();
    sql.mockReset();
});

describe("Worker picture routes", () => {
    it("saves a WebP picture through PUT /api/account/picture and returns its URL", async () => {
        routeFetch({ [`${NEON}/get-session`]: () => json({ user: { id: "user-1" } }) });
        sql.mockResolvedValue([{ updatedAt: new Date(123_456) }]);
        const res = await worker.fetch(
            new Request(`${ORIGIN}/api/account/picture`, {
                method: "PUT",
                headers: {
                    origin: ORIGIN,
                    cookie: COOKIE,
                    "content-type": "image/webp",
                    "content-length": String(WEBP.byteLength),
                },
                body: WEBP,
            }),
            env,
        );
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ url: `${ORIGIN}/api/picture/user-1?v=123456` });
    });

    it("serves a saved picture through GET /api/picture/:id", async () => {
        sql.mockResolvedValue([{ b64: Buffer.from(WEBP).toString("base64") }]);
        const res = await worker.fetch(new Request(`${ORIGIN}/api/picture/11111111-1111-4111-8111-111111111111`), env);
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe("image/webp");
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(WEBP);
    });

    it("answers 404 for anything but a UUID without touching the database", async () => {
        const res = await worker.fetch(new Request(`${ORIGIN}/api/picture/user-1`), env);
        expect(res.status).toBe(404);
        expect(sql).not.toHaveBeenCalled();
    });
});
