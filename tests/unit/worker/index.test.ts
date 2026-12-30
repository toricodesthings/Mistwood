import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COOKIE, ORIGIN, makeEnv } from "../../support/worker";

const mocks = vi.hoisted(() => ({
    proxyAuth: vi.fn(),
    continueSignIn: vi.fn(),
    deleteAccount: vi.fn(),
    revokeApps: vi.fn(),
    savePicture: vi.fn(),
    servePicture: vi.fn(),
    returnToApp: vi.fn(),
}));

vi.mock("../../../worker/auth-proxy", () => ({
    AUTH_PROXY_PREFIX: "/api/auth/",
    NO_STORE: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
    neonCookies: (request: Request) =>
        (request.headers.get("cookie") ?? "").split(";").filter((c) => c.trim().startsWith("__Secure-neon-auth.")),
    proxyAuth: mocks.proxyAuth,
    continueSignIn: mocks.continueSignIn,
}));
vi.mock("../../../worker/delete", () => ({ deleteAccount: mocks.deleteAccount }));
vi.mock("../../../worker/revoke", () => ({ revokeApps: mocks.revokeApps }));
vi.mock("../../../worker/picture", () => ({
    PICTURE_PATH: "/api/picture/",
    savePicture: mocks.savePicture,
    servePicture: mocks.servePicture,
}));
vi.mock("../../../worker/return", () => ({
    RETURN_PATH: "/api/return/",
    returnToApp: mocks.returnToApp,
}));

const { default: worker, ACCOUNT_PATHS } = await import("../../../worker/index");

const page = new Response("page");
const env = () => makeEnv({ ASSETS: { fetch: vi.fn().mockResolvedValue(page), connect: vi.fn() } });
const call = (path: string, init: RequestInit = {}, e = env()) =>
    worker.fetch(new Request(`${ORIGIN}${path}`, init), e).then((res) => ({ res, env: e }));

beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.continueSignIn.mockResolvedValue(undefined);
});
afterEach(() => vi.clearAllMocks());

describe("routing", () => {
    it.each(["GET", "POST", "DELETE"])("hands every %s under /api/auth/ to the proxy", async (method) => {
        mocks.proxyAuth.mockResolvedValue(new Response("proxied"));
        const { res } = await call("/api/auth/anything", { method, ...(method === "GET" ? {} : { body: "{}" }) });
        expect(await res.text()).toBe("proxied");
        const [request, , url] = mocks.proxyAuth.mock.calls[0];
        expect(request.method).toBe(method);
        expect(url.pathname).toBe("/api/auth/anything");
    });

    it("does not treat /api/auth (no trailing slash) as the proxy", async () => {
        const { res } = await call("/api/auth", { headers: { cookie: COOKIE } });
        expect(mocks.proxyAuth).not.toHaveBeenCalled();
        expect(res).toBe(page);
    });

    it.each([
        ["POST", "/api/account/delete", "deleteAccount", "{}"],
        ["POST", "/api/account/revoke", "revokeApps", "{}"],
        ["PUT", "/api/account/picture", "savePicture", new Uint8Array([1])],
        ["GET", "/api/picture/user-1", "servePicture", undefined],
        ["GET", "/api/return/wisp", "returnToApp", undefined],
    ] as const)("hands %s %s to %s", async (method, path, target, body) => {
        mocks[target].mockResolvedValue(new Response(target));
        const { res } = await call(path, { method, ...(body ? { body } : {}) });
        expect(await res.text()).toBe(target);
    });

    it.each(["/api/account/delete", "/api/account/revoke"])(
        "serves assets for GET %s instead of acting",
        async (path) => {
            const { res } = await call(path, { headers: { cookie: COOKIE } });
            expect(res).toBe(page);
            expect(mocks.deleteAccount).not.toHaveBeenCalled();
            expect(mocks.revokeApps).not.toHaveBeenCalled();
        },
    );
});

describe("/sign-in", () => {
    it("returns the fast-path redirect when the proxy continues the flow", async () => {
        const redirect = new Response(null, { status: 302, headers: { location: "https://app.test/cb" } });
        mocks.continueSignIn.mockResolvedValue(redirect);
        const { res, env: e } = await call("/sign-in?sig=1");
        expect(res).toBe(redirect);
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it("serves the handover page without the wood or font preloads when the edge can't finish an app sign-in", async () => {
        const html = `<head><link rel="preload" as="font" type="font/woff2" crossorigin href="/a.woff2" /><link rel="modulepreload" crossorigin fetchpriority="low" href="/account.js"><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><div class="wood optics"><div class="layer"></div></div></body>`;
        const e = makeEnv({
            ASSETS: {
                fetch: vi
                    .fn()
                    .mockResolvedValue(new Response(html, { headers: { "content-type": "text/html", etag: '"x"' } })),
                connect: vi.fn(),
            },
        });
        const { res } = await call("/sign-in?neon_auth_session_verifier=v&sig=1", {}, e);
        expect(await res.text()).toBe(
            '<head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div></body>',
        );
        expect(res.headers.get("content-type")).toBe("text/html");
        expect(res.headers.get("etag")).toBeNull();
    });

    it.each(["?neon_auth_session_verifier=v", "?neon_auth_session_verifier=&sig=1", "?sig=1", ""])(
        "serves the page unchanged for /sign-in%s when the flow isn't a handover",
        async (query) => {
            expect((await call(`/sign-in${query}`)).res).toBe(page);
        },
    );

    it("never tries to continue for non-GET methods", async () => {
        await call("/sign-in", { method: "POST", body: "{}" });
        expect(mocks.continueSignIn).not.toHaveBeenCalled();
    });
});

describe("signed-out redirects", () => {
    it.each([
        ["/", "/sign-in", {}],
        ["/devices", "/sign-in", {}],
        ["/allow?client_id=c&sig=s", "/sign-in?client_id=c&sig=s", {}],
        ["/", "/sign-in", { cookie: "theme=dark" }],
    ])("redirects cookie-less %s to %s with no caching", async (path, location, headers) => {
        const { res, env: e } = await call(path, { headers });
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe(location);
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it.each(["/", "/allow"])("serves %s when a Neon cookie or verifier is present", async (path) => {
        expect((await call(path, { headers: { cookie: COOKIE } })).res).toBe(page);
        expect((await call(`${path}?neon_auth_session_verifier=v`)).res).toBe(page);
    });

    it("only redirects GET", async () => {
        expect((await call("/", { method: "POST", body: "{}" })).res).toBe(page);
        expect((await call("/", { method: "HEAD" })).res).toBe(page);
    });

    it.each(["/privacy", "/assets/app.js", "/account"])("serves %s from assets without redirecting", async (path) => {
        expect((await call(path)).res).toBe(page);
    });

    it("lists every ACCOUNT_PATHS entry in wrangler.jsonc run_worker_first", () => {
        const raw = readFileSync(new URL("../../../wrangler.jsonc", import.meta.url), "utf8");
        const block = raw.match(/"run_worker_first"\s*:\s*\[([\s\S]*?)\]/)?.[1] ?? "";
        const configured = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
        for (const path of ACCOUNT_PATHS) expect(configured).toContain(path);
    });

    it("passes the original request to assets", async () => {
        const { env: e } = await call("/terms.html");
        expect((e.ASSETS.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0].url).toBe(`${ORIGIN}/terms.html`);
    });
});
