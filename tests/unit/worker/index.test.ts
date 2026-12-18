import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeEnv, ORIGIN } from "../../support/worker";

const mocks = vi.hoisted(() => ({
    proxyAuth: vi.fn(),
    continueSignIn: vi.fn(),
    deleteAccount: vi.fn(),
    revokeApps: vi.fn(),
    savePicture: vi.fn(),
    servePicture: vi.fn(),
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

const { default: worker, ACCOUNT_PATHS } = await import("../../../worker/index");

const COOKIE = "__Secure-neon-auth.session_token=abc";
const page = new Response("page");
const env = () => {
    const e = makeEnv();
    (e.ASSETS.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(page);
    return e;
};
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

    it("hands POST /api/account/delete to deleteAccount", async () => {
        mocks.deleteAccount.mockResolvedValue(new Response("deleted"));
        const { res } = await call("/api/account/delete", { method: "POST", body: "{}" });
        expect(await res.text()).toBe("deleted");
    });

    it("hands POST /api/account/revoke to revokeApps", async () => {
        mocks.revokeApps.mockResolvedValue(new Response("revoked"));
        const { res } = await call("/api/account/revoke", { method: "POST", body: "{}" });
        expect(await res.text()).toBe("revoked");
    });

    it("hands PUT /api/account/picture to savePicture", async () => {
        mocks.savePicture.mockResolvedValue(new Response("saved"));
        const { res } = await call("/api/account/picture", { method: "PUT", body: new Uint8Array([1]) });
        expect(await res.text()).toBe("saved");
    });

    it("hands GET /api/picture/* to servePicture", async () => {
        mocks.servePicture.mockResolvedValue(new Response("webp"));
        const { res } = await call("/api/picture/user-1");
        expect(await res.text()).toBe("webp");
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
        const html = `<head><link
            rel="preload" as="font" type="font/woff2" crossorigin href="/a.woff2" /><link rel="stylesheet" href="/app.css"></head><body><div class="wood optics"><div class="layer"></div></div><div id="root"></div></body>`;
        const e = makeEnv();
        (e.ASSETS.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
            new Response(html, { headers: { "content-type": "text/html", etag: '"x"' } }),
        );
        const { res } = await call("/sign-in?neon_auth_session_verifier=v&sig=1", {}, e);
        expect(await res.text()).toBe(
            '<head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div></body>',
        );
        expect(res.headers.get("content-type")).toBe("text/html");
        expect(res.headers.get("etag")).toBeNull();
    });

    it.each(["neon_auth_session_verifier=v", "neon_auth_session_verifier=&sig=1"])(
        "keeps the wood unless the provider's return leads on to an app (%s)",
        async (query) => {
            const { res } = await call(`/sign-in?${query}`);
            expect(res).toBe(page);
        },
    );

    it("serves the page when the flow can't be continued", async () => {
        const { res } = await call("/sign-in?sig=1");
        expect(res).toBe(page);
    });

    it("never tries to continue for non-GET methods", async () => {
        await call("/sign-in", { method: "POST", body: "{}" });
        expect(mocks.continueSignIn).not.toHaveBeenCalled();
    });

    it("never redirects a signed-out visitor away from /sign-in", async () => {
        expect((await call("/sign-in")).res).toBe(page);
    });
});

describe("signed-out redirects", () => {
    it("sends a cookie-less / to /sign-in with no caching", async () => {
        const { res, env: e } = await call("/");
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("/sign-in");
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it("sends a cookie-less /allow to /sign-in, keeping the query", async () => {
        const { res } = await call("/allow?client_id=c&sig=s");
        expect(res.headers.get("location")).toBe("/sign-in?client_id=c&sig=s");
    });

    it("ignores non-Neon cookies when deciding", async () => {
        const { res } = await call("/", { headers: { cookie: "theme=dark" } });
        expect(res.status).toBe(302);
    });

    it.each(["/", "/allow"])("serves %s when a Neon cookie is present", async (path) => {
        expect((await call(path, { headers: { cookie: COOKIE } })).res).toBe(page);
    });

    it.each(["/", "/allow"])("serves %s when a session verifier is being exchanged", async (path) => {
        expect((await call(`${path}?neon_auth_session_verifier=v`)).res).toBe(page);
    });

    it("only redirects GET", async () => {
        expect((await call("/", { method: "POST", body: "{}" })).res).toBe(page);
        expect((await call("/", { method: "HEAD" })).res).toBe(page);
    });

    it.each(["/privacy", "/assets/app.js", "/account"])("serves %s from assets without redirecting", async (path) => {
        expect((await call(path)).res).toBe(page);
    });

    it("sends a cookie-less /devices to /sign-in", async () => {
        const { res, env: e } = await call("/devices");
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("/sign-in");
        expect(e.ASSETS.fetch).not.toHaveBeenCalled();
    });

    it("lists every ACCOUNT_PATHS entry in wrangler.jsonc run_worker_first", () => {
        const raw = readFileSync(new URL("../../../wrangler.jsonc", import.meta.url), "utf8");
        const block = raw.match(/"run_worker_first"\s*:\s*\[([\s\S]*?)\]/)?.[1] ?? "";
        const configured = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
        for (const path of ACCOUNT_PATHS) {
            expect(configured).toContain(path);
        }
    });

    it("passes the original request to assets", async () => {
        const { env: e } = await call("/terms.html");
        expect((e.ASSETS.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0].url).toBe(`${ORIGIN}/terms.html`);
    });
});
