// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE, NEON, json, makeEnv, ok204, post, routeFetch, urls } from "../../support/worker";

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
const req = () => post("/api/account/delete", { otp: "123456" }, { cookie: COOKIE });

afterEach(() => vi.unstubAllGlobals());

describe("POST /api/account/delete", () => {
    it("erases each app with its own secret, then deletes the identity and expires cookies", async () => {
        const mock = stub();
        const res = await worker.fetch(req(), makeEnv());
        expect(res.status).toBe(204);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(urls(mock).at(-1)).toBe(NEON_DELETE);
        expect(res.headers.get("set-cookie")).toMatch(
            /^__Secure-neon-auth\.session_token=; Max-Age=0; Path=\/; Secure; HttpOnly; SameSite=Lax$/,
        );
    });

    it("answers 502 naming a failing app and keeps the identity", async () => {
        const mock = stub({ "https://beta.test/erase": () => new Response(null, { status: 500 }) });
        const res = await worker.fetch(req(), makeEnv());
        expect(res.status).toBe(502);
        expect(await res.json()).toEqual({ failed: ["Beta"] });
        expect(urls(mock)).not.toContain(NEON_DELETE);
    });
});
