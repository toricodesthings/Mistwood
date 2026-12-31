import { describe, expect, it } from "vitest";
import { nextThemeChoice } from "../../../src/ui/ThemePicker";

describe("ThemePicker", () => {
    it("cycles choices with arrow, Home, and End keys", () => {
        expect(nextThemeChoice("dark", "ArrowRight")).toBe("light");
        expect(nextThemeChoice("light", "ArrowDown")).toBe("system");
        expect(nextThemeChoice("system", "ArrowRight")).toBe("dark");
        expect(nextThemeChoice("dark", "ArrowLeft")).toBe("system");
        expect(nextThemeChoice("system", "ArrowUp")).toBe("light");
        expect(nextThemeChoice("system", "Home")).toBe("dark");
        expect(nextThemeChoice("dark", "End")).toBe("system");
        expect(nextThemeChoice("dark", "Enter")).toBeNull();
    });
});
