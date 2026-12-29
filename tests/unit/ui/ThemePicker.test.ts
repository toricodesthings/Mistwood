import { describe, expect, it } from "vitest";
import { THEME_OPTIONS, nextThemeChoice, themeOptionDescription } from "../../../src/ui/ThemePicker";

describe("ThemePicker", () => {
    it("offers Night, Daylight, and System in order", () => {
        expect(THEME_OPTIONS.map((o) => [o.choice, o.label])).toEqual([
            ["dark", "Night"],
            ["light", "Daylight"],
            ["system", "System"],
        ]);
    });

    it("includes the resolved OS theme in the System card description", () => {
        expect(themeOptionDescription("system", "dark")).toBe("Match device · Currently dark");
        expect(themeOptionDescription("system", "light")).toBe("Match device · Currently light");
        expect(themeOptionDescription("dark", "light")).toBe("Dark, atmospheric");
        expect(themeOptionDescription("light", "dark")).toBe("Light, airy");
    });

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
