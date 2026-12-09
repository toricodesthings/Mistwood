// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/apps", () => ({
    APPS: [
        {
            id: "alpha",
            name: "Alpha",
            color: ["#9fb0b4", "#56646e"],
            clientIds: ["a"],
            resource: "https://alpha.test",
            eraseUrl: "https://alpha.test/erase",
        },
        {
            id: "beta",
            name: "Beta",
            color: ["#9fb0b4", "#56646e"],
            clientIds: ["b"],
            resource: "https://beta.test",
            eraseUrl: "https://beta.test/erase",
        },
        {
            id: "quiet",
            name: "Quiet",
            color: ["#9fb0b4", "#56646e"],
            clientIds: ["q"],
            resource: "https://quiet.test",
        },
    ],
}));

const { default: worker } = await import("../../../worker/index");
import type { Env } from "../../../worker/env";

const NEON_DELETE = "https://console.neon.tech/api/v2/projects/proj/branches/br/auth/users/user-1";

function env(overrides: Partial<Env> = {}): Env {
    return {
        ASSETS: { fetch: vi.fn(), connect: vi.fn() },
        NEON_AUTH_BASE_URL: "https://auth.test/accounts/auth",
        NEON_API_KEY: "neon-key",
        NEON_PROJECT_ID: "proj",
        NEON_BRANCH_ID: "br",
        ERASE_SECRET_ALPHA: "alpha-secret",
        ERASE_SECRET_BETA: "beta-secret",
        ...overrides,
    } as unknown as Env;
}

const request = (
    body: object = { otp: "123456" },
    cookie = "__Secure-neon-auth.session_token=abc",
    origin: string | null = "https://account.test",
) =>
    new Request("https://account.test/api/account/delete", {
        method: "POST",
        headers: {
            ...(origin ? { origin } : {}),
            cookie,
            "content-type": "application/json",
        },
        body: JSON.stringify(body),
    });

interface Stub {
    session?: Response;
    otp?: Response;
    erase?: Record<string, Response>;
    neon?: Response;
}

function stubFetch(stub: Stub = {}) {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal(
        "fetch",
        vi.fn(async (input: URL | string, init?: RequestInit) => {
            const url = String(input);
            calls.push({ url, init });
            if (url.endsWith("/get-session"))
                return stub.session ?? Response.json({ user: { id: "user-1", email: "a@x.dev" } });
            if (url.endsWith("/check-verification-otp")) return stub.otp ?? Response.json({ success: true });
            if (url === NEON_DELETE) return stub.neon ?? new Response(null, { status: 200 });
            return stub.erase?.[url] ?? new Response(null, { status: 204 });
        }),
    );
    return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("POST /api/account/delete", () => {
    it("answers 503 before anything when Neon secrets are missing", async () => {
        const calls = stubFetch();
        const response = await worker.fetch(request(), env({ NEON_API_KEY: undefined }));
        expect(response.status).toBe(503);
        expect(calls).toHaveLength(0);
    });

    it("rejects missing or cross-site Origin with 403 before calling Neon", async () => {
        const calls = stubFetch();
        expect((await worker.fetch(request({ otp: "123456" }, "", null), env())).status).toBe(403);
        expect((await worker.fetch(request({ otp: "123456" }, "", "https://evil.example"), env())).status).toBe(403);
        expect(calls).toHaveLength(0);
    });

    it("rate limits before calling get-session", async () => {
        const calls = stubFetch();
        const limited = env({
            AUTH_SENSITIVE_LIMITER: { limit: vi.fn().mockResolvedValue({ success: false }) } as unknown as RateLimit,
        });
        expect((await worker.fetch(request(), limited)).status).toBe(429);
        expect(calls).toHaveLength(0);
    });

    it("answers 401 without a session", async () => {
        stubFetch({ session: new Response("{}", { status: 401 }) });
        expect((await worker.fetch(request(), env())).status).toBe(401);
    });

    it("answers 403 for a wrong code and calls no app", async () => {
        const calls = stubFetch({ otp: new Response("{}", { status: 400 }) });
        expect((await worker.fetch(request(), env())).status).toBe(403);
        expect(calls.some((call) => call.url.includes("/erase") || call.url === NEON_DELETE)).toBe(false);
    });

    it("answers 502 naming the app that failed and keeps the identity", async () => {
        const calls = stubFetch({ erase: { "https://beta.test/erase": new Response(null, { status: 500 }) } });
        const response = await worker.fetch(request(), env());
        expect(response.status).toBe(502);
        expect(await response.json()).toEqual({ failed: ["Beta"] });
        expect(calls.some((call) => call.url === NEON_DELETE)).toBe(false);
    });

    it("treats an app without its secret as failed", async () => {
        stubFetch();
        const response = await worker.fetch(request(), env({ ERASE_SECRET_BETA: undefined }));
        expect(response.status).toBe(502);
        expect(await response.json()).toEqual({ failed: ["Beta"] });
    });

    it("sends the erase to ERASE_URL_<ID> when it is set and trims whitespace", async () => {
        const calls = stubFetch();
        const response = await worker.fetch(
            request(),
            env({ ERASE_URL_ALPHA: " http://localhost:8787/erase\n", ERASE_SECRET_ALPHA: "alpha-secret\n" }),
        );
        expect(response.status).toBe(204);
        const alpha = calls.find((call) => call.url === "http://localhost:8787/erase")!;
        expect(new Headers(alpha.init!.headers).get("authorization")).toBe("Bearer alpha-secret");
        expect(calls.some((call) => call.url === "https://alpha.test/erase")).toBe(false);
    });

    it("erases each app with its own secret, then deletes the identity and expires cookies", async () => {
        const calls = stubFetch();
        const response = await worker.fetch(request(), env());
        expect(response.status).toBe(204);
        expect(response.headers.get("cache-control")).toBe("no-store");
        const alpha = calls.find((call) => call.url === "https://alpha.test/erase")!;
        const beta = calls.find((call) => call.url === "https://beta.test/erase")!;
        expect(new Headers(alpha.init!.headers).get("authorization")).toBe("Bearer alpha-secret");
        expect(new Headers(beta.init!.headers).get("authorization")).toBe("Bearer beta-secret");
        expect(JSON.parse(alpha.init!.body as string)).toEqual({ sub: "user-1" });
        expect(calls.some((call) => call.url.includes("quiet"))).toBe(false);
        expect(calls.at(-1)).toMatchObject({ url: NEON_DELETE, init: { method: "DELETE" } });
        expect(response.headers.get("set-cookie")).toMatch(
            /^__Secure-neon-auth\.session_token=; Max-Age=0; Path=\/; Secure; HttpOnly; SameSite=Lax$/,
        );
    });
});
