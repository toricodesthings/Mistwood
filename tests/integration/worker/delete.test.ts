// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE, NEON, ORIGIN, json, limiter, makeEnv, ok204, post, routeFetch, urls } from "../../support/worker";

vi.mock("../../../src/apps", async () => ({ APPS: (await import("../../fixtures/apps")).APPS }));
const { default: worker } = await import("../../../worker/index");

const NEON_DELETE = "https://console.neon.tech/api/v2/projects/proj/branches/br/auth/users/user-1";
const stub = (over: Record<string, () => Response | Promise<Response>> = {}) =>
    routeFetch({
        [`${NEON}/get-session`]: () => json({ user: { id: "user-1", email: "a@x.dev" } }),
        [`${NEON}/email-otp/check-verification-otp`]: () => json({ success: true }),
        [NEON_DELETE]: () => new Response(null, { status: 200 }),
        "https://alpha.test/erase": ok204,
        "https://beta.test/erase": ok204,
        ...over,
    });
const req = (headers?: Record<string, string>) => post("/api/account/delete", { otp: "123456" }, headers);

afterEach(() => vi.unstubAllGlobals());

describe("POST /api/account/delete", () => {
    it("answers 503 before anything when Neon secrets are missing", async () => {
        const mock = stub();
        expect((await worker.fetch(req(), makeEnv({ NEON_API_KEY: undefined }))).status).toBe(503);
        expect(mock).not.toHaveBeenCalled();
    });

    it("rejects missing or cross-site Origin with 403 before calling Neon", async () => {
        const mock = stub();
        const noOrigin = new Request(`${ORIGIN}/api/account/delete`, { method: "POST", body: '{"otp":"123456"}' });
        expect((await worker.fetch(noOrigin, makeEnv())).status).toBe(403);
        expect((await worker.fetch(req({ origin: "https://evil.example", cookie: "" }), makeEnv())).status).toBe(403);
        expect(mock).not.toHaveBeenCalled();
    });

    it("rate limits before calling get-session", async () => {
        const mock = stub();
        const res = await worker.fetch(req(), makeEnv({ AUTH_SENSITIVE_LIMITER: limiter(false) }));
        expect(res.status).toBe(429);
        expect(mock).not.toHaveBeenCalled();
    });

    it("answers 401 without a session", async () => {
        stub({ [`${NEON}/get-session`]: () => json({}, 401) });
        expect((await worker.fetch(req(), makeEnv())).status).toBe(401);
    });

    it("answers 403 for a wrong code and calls no app", async () => {
        const mock = stub({ [`${NEON}/email-otp/check-verification-otp`]: () => json({}, 400) });
        expect((await worker.fetch(req(), makeEnv())).status).toBe(403);
        expect(urls(mock).some((u) => u.includes("/erase") || u === NEON_DELETE)).toBe(false);
    });

    it("answers 502 naming the app that failed and keeps the identity", async () => {
        const mock = stub({ "https://beta.test/erase": () => new Response(null, { status: 500 }) });
        const res = await worker.fetch(req(), makeEnv());
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ failed: ["Beta"] });
        expect(urls(mock)).not.toContain(NEON_DELETE);
    });

    it("treats an app without its secret as failed", async () => {
        stub();
        const res = await worker.fetch(req(), makeEnv({ ERASE_SECRET_BETA: undefined }));
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ failed: ["Beta"] });
    });

    it("sends the erase to ERASE_URL_<ID> when it is set and trims whitespace", async () => {
        const mock = stub({ "http://localhost:8787/erase": ok204 });
        const env = makeEnv({
            ERASE_URL_ALPHA: " http://localhost:8787/erase\n",
            ERASE_SECRET_ALPHA: "alpha-secret\n",
        });
        expect((await worker.fetch(req(), env)).status).toBe(204);
        const call = mock.mock.calls.find(([u]) => String(u) === "http://localhost:8787/erase")!;
        expect(new Headers((call[1] as RequestInit).headers).get("authorization")).toBe("Bearer alpha-secret");
        expect(urls(mock)).not.toContain("https://alpha.test/erase");
    });

    it("erases each app with its own secret, then deletes the identity and expires cookies", async () => {
        const mock = stub();
        const res = await worker.fetch(req({ cookie: COOKIE }), makeEnv());
        expect(res.status).toBe(204);
        expect(res.headers.get("cache-control")).toBe("no-store");
        const byUrl = new Map(mock.mock.calls.map(([u, init]) => [String(u), init as RequestInit]));
        expect(new Headers(byUrl.get("https://alpha.test/erase")!.headers).get("authorization")).toBe(
            "Bearer alpha-secret",
        );
        expect(new Headers(byUrl.get("https://beta.test/erase")!.headers).get("authorization")).toBe(
            "Bearer beta-secret",
        );
        expect(JSON.parse(byUrl.get("https://alpha.test/erase")!.body as string)).toEqual({ sub: "user-1" });
        expect(urls(mock).some((u) => u.includes("quiet"))).toBe(false);
        expect(urls(mock).at(-1)).toBe(NEON_DELETE);
        expect(byUrl.get(NEON_DELETE)!.method).toBe("DELETE");
        expect(res.headers.get("set-cookie")).toMatch(
            /^__Secure-neon-auth\.session_token=; Max-Age=0; Path=\/; Secure; HttpOnly; SameSite=Lax$/,
        );
    });
});
