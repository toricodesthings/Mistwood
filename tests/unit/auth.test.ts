import { afterEach, describe, expect, it, vi } from "vitest";

vi.stubGlobal("location", { origin: "http://localhost:5173", href: "http://localhost:5173/" });

const { auth, notifyRevoke, TOO_MANY } = await import("../../src/auth");
const { tooManyTries } = await import("../../worker/auth-proxy");

describe("auth client", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.stubGlobal("location", { origin: "http://localhost:5173", href: "http://localhost:5173/" });
    });

    it("resolves { data: null, error: { status } } on 401 instead of rejecting", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 })),
        );

        const result = await auth.listAccounts();
        expect(result).toEqual({ data: null, error: { status: 401 } });
    });

    it("preserves HTTP status on nested plugin calls like emailOtp and oauth2", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response(JSON.stringify({ message: "Too many requests" }), { status: 429 })),
        );

        const otp = await auth.emailOtp.sendVerificationOtp({ email: "a@b.c", type: "sign-in" });
        expect(otp).toEqual({ data: null, error: { status: 429 } });

        const consents = await auth.oauth2.getConsents();
        expect(consents).toEqual({ data: null, error: { status: 429 } });
    });

    it("passes successful responses through unchanged", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(
                async () =>
                    new Response(JSON.stringify([{ providerId: "google" }]), {
                        status: 200,
                        headers: { "content-type": "application/json" },
                    }),
            ),
        );

        const result = await auth.listAccounts();
        expect(result.error).toBeNull();
        expect(result.data).toEqual([{ providerId: "google" }]);
    });

    it("resolves status 0 when the network fails, instead of rejecting", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => Promise.reject(new TypeError("offline"))),
        );
        expect(await auth.getSession()).toEqual({ data: null, error: { status: 0 } });
    });

    it("talks to the same-origin proxy, never to Neon directly", async () => {
        const fetchMock = vi.fn(async () => new Response("null", { status: 200 }));
        vi.stubGlobal("fetch", fetchMock);
        await auth.getSession();
        const [input] = fetchMock.mock.calls[0] as unknown as [Request | URL | string];
        const url = input instanceof Request ? input.url : String(input);
        expect(url).toBe("http://localhost:5173/api/auth/get-session");
    });

    it("keeps non-promise members usable through the proxy", () => {
        expect(typeof auth.oauth2.consent).toBe("function");
        expect(typeof auth.signIn.emailOtp).toBe("function");
    });
});

describe("notifyRevoke", () => {
    afterEach(() => vi.unstubAllGlobals());
    const stub = (impl: () => Promise<Response>) => {
        const mock = vi.fn(impl);
        vi.stubGlobal("fetch", mock);
        return mock;
    };

    it("posts the reason as JSON to the revoke endpoint", async () => {
        const mock = stub(async () => new Response(null, { status: 200 }));
        expect(await notifyRevoke("signed_out")).toBe(true);
        const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe("/api/account/revoke");
        expect(init.method).toBe("POST");
        expect(init.headers).toEqual({ "content-type": "application/json" });
        expect(JSON.parse(init.body as string)).toEqual({ reason: "signed_out" });
    });

    it("names the app when given one", async () => {
        const mock = stub(async () => new Response(null, { status: 200 }));
        await notifyRevoke("disconnected", "cadence");
        const [, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
        expect(JSON.parse(init.body as string)).toEqual({ reason: "disconnected", appId: "cadence" });
    });

    it("answers false when the server refuses", async () => {
        stub(async () => new Response(null, { status: 502 }));
        expect(await notifyRevoke("signed_out")).toBe(false);
    });

    it("answers false instead of rejecting when offline", async () => {
        stub(() => Promise.reject(new TypeError("offline")));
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
        vi.stubGlobal("location", { origin: "http://localhost:5173", href: "http://localhost:5173/" });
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

    it("leaves non-promise and null results alone", async () => {
        const client = await withClient({
            plain: () => 7,
            nothing: () => null,
            thenless: () => ({ a: 1 }),
            nada: null,
        });
        expect(client.plain()).toBe(7);
        expect(client.nothing()).toBeNull();
        expect(client.thenless()).toEqual({ a: 1 });
        expect(client.nada).toBeNull();
    });

    it("lets a resolved value through untouched", async () => {
        const client = await withClient({ ok: () => Promise.resolve({ data: 1, error: null }) });
        expect(await client.ok()).toEqual({ data: 1, error: null });
    });
});
