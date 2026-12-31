import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE, NEON, ORIGIN, json, limiter, makeEnv, routeFetch } from "../../support/worker";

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
const { savePicture, servePicture } = await import("../../../worker/picture");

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
const ID = "11111111-1111-4111-8111-111111111111";
const serve = (path: string, over = env) => {
    const url = new URL(`${ORIGIN}${path}`);
    return servePicture(new Request(url), over, url);
};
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
        ["a body of unknown size", put(WEBP, { "content-length": "" }), 411],
    ])("refuses %s before touching the session", async (_name, request, status) => {
        const fetch = signedIn();
        expect((await savePicture(request, env)).status).toBe(status);
        expect(fetch).not.toHaveBeenCalled();
        expect(sql).not.toHaveBeenCalled();
    });

    it.each([
        ["PNG", "\x89PNG\r\n\x1a\n........"],
        ["another RIFF format", "RIFF....WAVEfmt "],
    ])("refuses %s bytes sent as WebP", async (_, bytes) => {
        signedIn();
        expect((await savePicture(put(new TextEncoder().encode(bytes)), env)).status).toBe(400);
        expect(sql).not.toHaveBeenCalled();
    });

    it("refuses a body bigger than it declared", async () => {
        signedIn();
        const body = new Uint8Array(70_000);
        body.set(WEBP);
        expect((await savePicture(put(body, { "content-length": "20" }), env)).status).toBe(413);
        expect(sql).not.toHaveBeenCalled();
    });

    it.each([
        ["401 to a visitor who is not signed in", () => json(null), 401],
        ["502, not 401, when the session can't be read", () => Promise.reject(new TypeError("down")), 502],
    ])("answers %s", async (_, session, status) => {
        routeFetch({ [`${NEON}/get-session`]: session });
        expect((await savePicture(put(WEBP), env)).status).toBe(status);
    });

    it("is unavailable without a database", async () => {
        expect((await savePicture(put(WEBP), makeEnv())).status).toBe(503);
    });
});

describe("servePicture", () => {
    it("serves the stored WebP, cached for good when versioned", async () => {
        sql.mockResolvedValue([{ b64: btoa(String.fromCharCode(...WEBP)) }]);
        const res = await serve(`/api/picture/${ID}?v=1`);
        expect(res.headers.get("content-type")).toBe("image/webp");
        expect(res.headers.get("cache-control")).toContain("immutable");
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(WEBP);
        expect((await serve(`/api/picture/${ID}`)).headers.get("cache-control")).not.toContain("immutable");
    });

    it("answers 404 for an unknown user, and for anything but a UUID without a query", async () => {
        sql.mockResolvedValue([]);
        expect((await serve(`/api/picture/${ID}`)).status).toBe(404);
        sql.mockClear();
        expect((await serve("/api/picture/user-1")).status).toBe(404);
        expect((await serve("/api/picture/a%27b")).status).toBe(404);
        expect(sql).not.toHaveBeenCalled();
    });

    it("is rate limited before it queries", async () => {
        const limited = makeEnv({ DATABASE_URL: "postgres://db", AUTH_LIMITER: limiter(false) });
        expect((await serve(`/api/picture/${ID}`, limited)).status).toBe(429);
        expect(sql).not.toHaveBeenCalled();
    });
});

describe("database failures", () => {
    it("answers 502 and logs no parameters", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        sql.mockRejectedValue(new Error(`Failed query: x params: ${ID}`));
        signedIn();
        expect((await savePicture(put(WEBP), env)).status).toBe(502);
        expect((await serve(`/api/picture/${ID}`)).status).toBe(502);
        expect(JSON.stringify(warn.mock.calls)).not.toContain(ID);
        warn.mockRestore();
    });
});
