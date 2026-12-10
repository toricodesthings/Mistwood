import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE, NEON, ORIGIN, json, makeEnv, routeFetch } from "../../support/worker";

// Stands in for the two Drizzle chains picture.ts builds; each ends in the `sql` mock.
const sql = vi.fn();
const values = vi.fn();
vi.mock("../../../worker/db/client", () => {
    const chain: Record<string, unknown> = {};
    for (const key of ["from", "onConflictDoUpdate"]) chain[key] = () => chain;
    chain.where = chain.returning = (...args: unknown[]) => sql(...args);
    return {
        db: () => ({
            insert: () => ({ values: (...args: unknown[]) => (values(...args), chain) }),
            select: () => chain,
        }),
    };
});
const { isWebp, savePicture, servePicture } = await import("../../../worker/picture");

afterEach(() => {
    vi.unstubAllGlobals();
    sql.mockReset();
    values.mockReset();
});

const WEBP: Uint8Array<ArrayBuffer> = new Uint8Array([
    ...new TextEncoder().encode("RIFF"),
    0,
    0,
    0,
    0,
    ...new TextEncoder().encode("WEBPVP8 "),
]);
const env = makeEnv({ DATABASE_URL: "postgres://db" });
const put = (body: Uint8Array<ArrayBuffer>, headers: Record<string, string> = {}) =>
    new Request(`${ORIGIN}/api/account/picture`, {
        method: "PUT",
        headers: {
            origin: ORIGIN,
            cookie: COOKIE,
            "content-type": "image/webp",
            "content-length": String(body.length),
            ...headers,
        },
        body,
    });
const signedIn = () => routeFetch({ [`${NEON}/get-session`]: () => json({ user: { id: "user-1" } }) });

describe("isWebp", () => {
    it("accepts a RIFF/WEBP header and rejects anything else", () => {
        expect(isWebp(WEBP)).toBe(true);
        expect(isWebp(new TextEncoder().encode("\x89PNG\r\n\x1a\n........"))).toBe(false);
    });
});

describe("savePicture", () => {
    it("stores the bytes and returns a versioned URL", async () => {
        signedIn();
        sql.mockResolvedValue([{ updatedAt: new Date(1700) }]);
        const res = await savePicture(put(WEBP), env);
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ url: `${ORIGIN}/api/picture/user-1?v=1700` });
        expect(values).toHaveBeenCalledWith({ userId: "user-1", webp: WEBP });
    });

    it.each([
        ["another origin", put(WEBP, { origin: "https://evil.test" }), 403],
        ["a non-WebP type", put(WEBP, { "content-type": "image/png" }), 415],
        ["an oversize body", put(WEBP, { "content-length": "70000" }), 413],
    ])("refuses %s before touching the session", async (_name, request, status) => {
        const fetch = signedIn();
        expect((await savePicture(request, env)).status).toBe(status);
        expect(fetch).not.toHaveBeenCalled();
        expect(sql).not.toHaveBeenCalled();
    });

    it("refuses bytes that are not WebP", async () => {
        signedIn();
        expect((await savePicture(put(new Uint8Array(20)), env)).status).toBe(400);
        expect(sql).not.toHaveBeenCalled();
    });

    it("refuses a visitor who is not signed in", async () => {
        routeFetch({ [`${NEON}/get-session`]: () => json(null) });
        expect((await savePicture(put(WEBP), env)).status).toBe(401);
    });

    it("is unavailable without a database", async () => {
        expect((await savePicture(put(WEBP), makeEnv())).status).toBe(503);
    });
});

describe("servePicture", () => {
    it("serves the stored WebP, cached for good when versioned", async () => {
        sql.mockResolvedValue([{ b64: btoa(String.fromCharCode(...WEBP)) }]);
        const res = await servePicture(new URL(`${ORIGIN}/api/picture/user-1?v=1`), env);
        expect(res.headers.get("content-type")).toBe("image/webp");
        expect(res.headers.get("cache-control")).toContain("immutable");
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(WEBP);
    });

    it("answers 404 for an unknown user or a malformed id", async () => {
        sql.mockResolvedValue([]);
        expect((await servePicture(new URL(`${ORIGIN}/api/picture/user-1`), env)).status).toBe(404);
        expect((await servePicture(new URL(`${ORIGIN}/api/picture/a%27b`), env)).status).toBe(404);
    });
});
