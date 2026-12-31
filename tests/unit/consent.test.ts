import { describe, expect, it } from "vitest";
import { canContinue, scopeLines } from "../../src/consent";

describe("scopeLines", () => {
    it("shows every scope an app asks for, in a fixed order, and none it doesn't know", () => {
        const shown = (scope: string) => scopeLines(scope).map(([name]) => name);
        expect(shown("offline_access  email admin profile openid")).toEqual([
            "openid",
            "profile",
            "email",
            "offline_access",
        ]);
        expect(shown("email")).toEqual(["email"]);
        expect(shown("")).toEqual([]);
    });
});

describe("canContinue", () => {
    const q = (query: string) => new URLSearchParams(query);

    it("needs a signed OAuth request", () => {
        expect(canContinue(q("client_id=c"))).toBe(false);
        expect(canContinue(q("sig=abc"))).toBe(true);
        expect(canContinue(q("sig="))).toBe(true);
    });

    it.each(["login", "create", "select_account login", "login consent", "create login"])(
        "refuses when the app asked for a fresh sign-in (prompt=%s)",
        (prompt) => {
            expect(canContinue(q(new URLSearchParams({ sig: "a", prompt }).toString()))).toBe(false);
        },
    );

    it.each(["none", "consent", "select_account", "logins", "relogin"])("allows prompt=%s", (prompt) => {
        expect(canContinue(q(new URLSearchParams({ sig: "a", prompt }).toString()))).toBe(true);
    });
});
