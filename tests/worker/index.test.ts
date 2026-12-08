// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../../worker/env";
import worker from "../../worker/index";

const COOKIE = "__Secure-neon-auth.session_token=abc";

function limiter(allowed: number) {
    const seen = new Map<string, number>();
    return {
        limit: vi.fn(async ({ key }: { key: string }) => {
            seen.set(key, (seen.get(key) ?? 0) + 1);
            return { success: seen.get(key)! <= allowed };
        }),
    };
}

function env(): Env {
    return {
        ASSETS: { fetch: vi.fn().mockResolvedValue(new Response("page")), connect: vi.fn() },
        NEON_AUTH_BASE_URL: "https://auth.test/accounts/auth",
        AUTH_LIMITER: limiter(300),
        AUTH_SENSITIVE_LIMITER: limiter(2),
        AUTH_EMAIL_LIMITER: limiter(3),
    } as unknown as Env;
}

const json = (body: unknown, init: ResponseInit = {}) =>
    new Response(JSON.stringify(body), { headers: { "content-type": "application/json" }, ...init });

afterEach(() => vi.unstubAllGlobals());

describe("auth proxy", () => {
    it("forwards only Neon cookies and returns first-party Set-Cookie", async () => {
        const upstream = vi.fn(async () => {
            const headers = new Headers({ "content-type": "application/json" });
            headers.append(
                "set-cookie",
                "__Secure-neon-auth.session_token=new; Domain=neon.tech; Secure; SameSite=Lax; Path=/",
            );
            return new Response("{}", { headers });
        });
        vi.stubGlobal("fetch", upstream);
        const request = new Request("https://account.test/api/auth/get-session", {
            headers: { cookie: `${COOKIE}; tracking=1` },
        });
        const response = await worker.fetch(request, env());
        const [url, init] = upstream.mock.calls[0] as unknown as [URL, RequestInit];
        expect(String(url)).toBe("https://auth.test/accounts/auth/get-session");
        expect(new Headers(init.headers).get("cookie")).toBe(COOKIE);
        const cookie = response.headers.get("set-cookie")!;
        expect(cookie).not.toMatch(/domain=/i);
        expect(cookie).toContain("SameSite=Lax");
    });

    it.each(["oauth2/continue", "oauth2/consent"])("forwards %s with cookies", async (path) => {
        const upstream = vi.fn(async () => json({}));
        vi.stubGlobal("fetch", upstream);
        await worker.fetch(
            new Request(`https://account.test/api/auth/${path}`, {
                method: "POST",
                headers: { origin: "https://account.test", cookie: COOKIE, "content-type": "application/json" },
                body: "{}",
            }),
            env(),
        );
        const [url, init] = upstream.mock.calls[0] as unknown as [URL, RequestInit];
        expect(String(url)).toBe(`https://auth.test/accounts/auth/${path}`);
        expect(new Headers(init.headers).get("cookie")).toBe(COOKIE);
    });

    it("rejects missing or cross-site Origin on POST with 403 without reaching Neon", async () => {
        const upstream = vi.fn(async () => json({}));
        vi.stubGlobal("fetch", upstream);
        const e = env();
        const missing = await worker.fetch(
            new Request("https://account.test/api/auth/sign-out", { method: "POST", body: "{}" }),
            e,
        );
        const crossSite = await worker.fetch(
            new Request("https://account.test/api/auth/sign-out", {
                method: "POST",
                headers: { origin: "https://evil.example" },
                body: "{}",
            }),
            e,
        );
        expect(missing.status).toBe(403);
        expect(crossSite.status).toBe(403);
        expect(upstream).not.toHaveBeenCalled();
    });

    it("rejects oversized POST bodies with 413 without reaching Neon", async () => {
        const upstream = vi.fn(async () => json({}));
        vi.stubGlobal("fetch", upstream);
        const response = await worker.fetch(
            new Request("https://account.test/api/auth/update-user", {
                method: "POST",
                headers: { origin: "https://account.test", "content-type": "application/json" },
                body: "x".repeat(20_000),
            }),
            env(),
        );
        expect(response.status).toBe(413);
        expect(upstream).not.toHaveBeenCalled();
    });

    it("answers 429 on the third sensitive POST without reaching Neon", async () => {
        const upstream = vi.fn(async () => json({}));
        vi.stubGlobal("fetch", upstream);
        const e = env();
        const send = () =>
            worker.fetch(
                new Request("https://account.test/api/auth/email-otp/check-verification-otp", {
                    method: "POST",
                    headers: {
                        origin: "https://account.test",
                        "content-type": "application/json",
                        "cf-connecting-ip": "203.0.113.9",
                    },
                    body: "{}",
                }),
                e,
            );
        expect((await send()).status).toBe(200);
        expect((await send()).status).toBe(200);
        const refused = await send();
        expect(refused.status).toBe(429);
        expect(upstream).toHaveBeenCalledTimes(2);
    });
});

describe("/sign-in fast path", () => {
    const query = "response_type=code&client_id=c1&state=a%20b&scope=openid+email&sig=s1";
    const get = (search: string, cookie?: string) =>
        new Request(`https://account.test/sign-in${search}`, { headers: cookie ? { cookie } : {} });

    it("continues upstream with the query byte-for-byte and answers 302", async () => {
        const upstream = vi.fn(async () => json({ url: "http://127.0.0.1:61900/callback?code=x" }));
        vi.stubGlobal("fetch", upstream);
        const e = env();
        const response = await worker.fetch(get(`?${query}`, COOKIE), e);
        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toBe("http://127.0.0.1:61900/callback?code=x");
        expect(upstream).toHaveBeenCalledTimes(1);
        const [url, init] = upstream.mock.calls[0] as unknown as [URL, RequestInit];
        expect(String(url)).toBe("https://auth.test/accounts/auth/oauth2/continue");
        expect(JSON.parse(new TextDecoder().decode(init.body as ArrayBuffer))).toEqual({
            selected: true,
            oauth_query: query,
        });
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it.each([
        ["no cookie", `?${query}`, undefined],
        ["no query", "", COOKIE],
        ["no sig", "?client_id=c1", COOKIE],
        ["prompt=login", `?${query}&prompt=login`, COOKIE],
        ["prompt=create", `?${query}&prompt=create`, COOKIE],
    ])("serves the page with %s and makes no upstream call", async (_name, search, cookie) => {
        const upstream = vi.fn();
        vi.stubGlobal("fetch", upstream);
        const e = env();
        await worker.fetch(get(search, cookie), e);
        expect(upstream).not.toHaveBeenCalled();
        expect(e.ASSETS.fetch).toHaveBeenCalledTimes(1);
    });

    it("serves the page without calling upstream when rate limited", async () => {
        const upstream = vi.fn();
        vi.stubGlobal("fetch", upstream);
        const e = { ...env(), AUTH_LIMITER: limiter(0) } as unknown as Env;
        await worker.fetch(get(`?${query}`, COOKIE), e);
        expect(upstream).not.toHaveBeenCalled();
        expect(e.ASSETS.fetch).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["an error", async () => json({ message: "no" }, { status: 401 })],
        ["a missing url", async () => json({})],
        ["a network failure", async () => Promise.reject(new Error("down"))],
    ])("serves the page when upstream gives %s", async (_name, impl) => {
        vi.stubGlobal("fetch", vi.fn(impl));
        const e = env();
        await worker.fetch(get(`?${query}`, COOKIE), e);
        expect(e.ASSETS.fetch).toHaveBeenCalledTimes(1);
    });
});
