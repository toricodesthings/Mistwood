import { afterEach, describe, expect, it, vi } from "vitest";

vi.stubGlobal("location", { origin: "http://localhost:5173", href: "http://localhost:5173/" });

const { auth } = await import("../src/auth");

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
});
