import { describe, expect, it } from "vitest";
import { canContinue, scopeLines } from "../../src/consent";

describe("scopeLines", () => {
    it("maps every scope to its plain line in a fixed order", () => {
        expect(scopeLines("offline_access email profile openid")).toEqual([
            ["openid", "Know it's you"],
            ["profile", "See your name and picture"],
            ["email", "See your email address"],
            ["offline_access", "Stay signed in"],
        ]);
    });

    it("tolerates extra spaces", () => {
        expect(scopeLines("openid  email")).toEqual([
            ["openid", "Know it's you"],
            ["email", "See your email address"],
        ]);
    });

    it("drops unknown scopes", () => {
        expect(scopeLines("admin delete")).toEqual([]);
        expect(scopeLines("")).toEqual([]);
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
