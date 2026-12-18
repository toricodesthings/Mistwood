import { afterEach, describe, expect, it, vi } from "vitest";
import { json } from "../support/worker";

const LOC = { origin: "http://localhost:5173", href: "http://localhost:5173/" };
vi.stubGlobal("location", LOC);

const { auth, notifyRevoke, TOO_MANY } = await import("../../src/auth");
const { tooManyTries } = await import("../../worker/auth-proxy");
const stubFetch = (impl: () => Promise<Response>) => {
    const mock = vi.fn(impl);
    vi.stubGlobal("fetch", mock);
    return mock;
};

describe("auth client", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.stubGlobal("location", LOC);
    });

    it("resolves { data: null, error: { status } } on errors, nested plugins, and network failures", async () => {
        stubFetch(async () => json({ message: "Unauthorized" }, 401));
        expect(await auth.listAccounts()).toEqual({ data: null, error: { status: 401 } });

        stubFetch(async () => json({ message: "Too many requests" }, 429));
        expect(await auth.emailOtp.sendVerificationOtp({ email: "a@b.c", type: "sign-in" })).toEqual({
            data: null,
            error: { status: 429 },
        });
        expect(await auth.oauth2.getConsents()).toEqual({ data: null, error: { status: 429 } });

        stubFetch(() => Promise.reject(new TypeError("offline")));
        expect(await auth.getSession()).toEqual({ data: null, error: { status: 0 } });
    });

    it("passes successful responses through unchanged and talks to the same-origin proxy", async () => {
        const mock = stubFetch(async () => json([{ providerId: "google" }]));
        const result = await auth.listAccounts();
        expect(result).toEqual({ data: [{ providerId: "google" }], error: null });
        const [input] = mock.mock.calls[0] as unknown as [Request | URL | string];
        expect(input instanceof Request ? input.url : String(input)).toBe(
            "http://localhost:5173/api/auth/list-accounts",
        );
    });

    it("keeps non-promise members usable through the proxy", () => {
        expect(typeof auth.oauth2.consent).toBe("function");
        expect(typeof auth.signIn.emailOtp).toBe("function");
    });
});

describe("notifyRevoke", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("posts the reason (and optional appId) as JSON to /api/account/revoke", async () => {
        const mock = stubFetch(async () => new Response(null, { status: 200 }));
        expect(await notifyRevoke("signed_out")).toBe(true);
        const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe("/api/account/revoke");
        expect(init.method).toBe("POST");
        expect(init.headers).toEqual({ "content-type": "application/json" });
        expect(JSON.parse(init.body as string)).toEqual({ reason: "signed_out" });

        await notifyRevoke("disconnected", "cadence");
        expect(JSON.parse((mock.mock.calls[1] as unknown as [string, RequestInit])[1].body as string)).toEqual({
            reason: "disconnected",
            appId: "cadence",
        });
    });

    it("answers false when the server refuses or offline", async () => {
        stubFetch(async () => new Response(null, { status: 502 }));
        expect(await notifyRevoke("signed_out")).toBe(false);
        stubFetch(() => Promise.reject(new TypeError("offline")));
        expect(await notifyRevoke("signed_out")).toBe(false);
    });
});

describe("TOO_MANY", () => {
    it("is the same sentence the Worker sends on 429", async () => {
        expect(((await tooManyTries().json()) as { message: string }).message).toBe(TOO_MANY);
    });
});

describe("auth client: error mapping", () => {
    afterEach(() => {
        vi.doUnmock("@neon/auth");
        vi.resetModules();
    });

    async function withClient(client: object) {
        vi.resetModules();
        vi.stubGlobal("location", LOC);
        vi.doMock("@neon/auth", () => ({ createAuthClient: () => client }));
        return (await import("../../src/auth")).auth as unknown as Record<string, (...a: unknown[]) => unknown>;
    }

    it.each([
        ["a nested error status", { error: { status: 403 } }, 403],
        ["a top-level status", { status: 500 }, 500],
        ["the nested status over the top-level one", { error: { status: 429 }, status: 500 }, 429],
        ["no status at all", new Error("boom"), 0],
        ["a bare rejection", undefined, 0],
    ])("maps a thrown error with %s to { data: null, error: { status } }", async (_, thrown, status) => {
        const client = await withClient({ listAccounts: () => Promise.reject(thrown) });
        expect(await client.listAccounts()).toEqual({ data: null, error: { status } });
    });

    it("leaves non-promise, null, and resolved values untouched", async () => {
        const client = await withClient({
            plain: () => 7,
            nothing: () => null,
            thenless: () => ({ a: 1 }),
            nada: null,
            ok: () => Promise.resolve({ data: 1, error: null }),
        });
        expect(client.plain()).toBe(7);
        expect(client.nothing()).toBeNull();
        expect(client.thenless()).toEqual({ a: 1 });
        expect(client.nada).toBeNull();
        expect(await client.ok()).toEqual({ data: 1, error: null });
    });
});
