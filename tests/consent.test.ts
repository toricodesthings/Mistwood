import { describe, expect, it } from "vitest";
import { scopeLines } from "../src/consent";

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
