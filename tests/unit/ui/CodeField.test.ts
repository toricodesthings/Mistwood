import { describe, expect, it } from "vitest";
import { cleanCode } from "../../../src/ui/CodeField";

describe("cleanCode", () => {
    it("strips non-digits and keeps at most six digits", () => {
        expect(cleanCode("12-34 56")).toBe("123456");
        expect(cleanCode("12-34 567")).toBe("123456");
        expect(cleanCode("ab12cd")).toBe("12");
    });
});
