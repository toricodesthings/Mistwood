import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ACCOUNT_PATHS } from "../../../worker/index";

vi.stubGlobal("location", { origin: "https://accounts.mistwood.link", href: "https://accounts.mistwood.link/" });
const { DELETE_PHRASE, VIEWS, isCurrentNavLink, matchesDeletePhrase, onNavClick } =
    await import("../../../src/views/Account");
const accountSource = readFileSync(new URL("../../../src/views/Account.tsx", import.meta.url), "utf8");

describe("account routes", () => {
    it("registers every view path in the Worker's ACCOUNT_PATHS", () => {
        for (const view of VIEWS) {
            expect(ACCOUNT_PATHS).toContain(view.path);
        }
    });

    it("bundles terms and privacy inline and never animates card height on view switch", () => {
        expect(accountSource).toContain('import termsHtml from "../../terms.html?raw"');
        expect(accountSource).toContain('import privacyHtml from "../../privacy.html?raw"');
        expect(accountSource).not.toMatch(/fetch\(`\/\$\{name\}\.html`\)/);
        expect(accountSource).not.toMatch(/door\.animate\s*\(/);
    });
});

describe("isCurrentNavLink", () => {
    it("highlights settings on delete and browse on settings, delete, or about views", () => {
        expect(isCurrentNavLink("settings", "delete")).toBe(true);
        expect(isCurrentNavLink("profile", "delete")).toBe(false);
        expect(isCurrentNavLink("browse", "settings")).toBe(true);
        expect(isCurrentNavLink("browse", "delete")).toBe(true);
        expect(isCurrentNavLink("browse", "help")).toBe(true);
        expect(isCurrentNavLink("browse", "profile")).toBe(false);
    });
});

describe("matchesDeletePhrase", () => {
    it("matches the confirmation phrase case-insensitively after trimming", () => {
        expect(matchesDeletePhrase(DELETE_PHRASE)).toBe(true);
        expect(matchesDeletePhrase("  DELETE MY ACCOUNT  ")).toBe(true);
        expect(matchesDeletePhrase("Delete My Account")).toBe(true);
        expect(matchesDeletePhrase("delete account")).toBe(false);
        expect(matchesDeletePhrase("")).toBe(false);
    });
});

describe("onNavClick", () => {
    it("keeps the click from reaching preact-iso so only the transition routes", () => {
        const onNavigate = vi.fn();
        const event = { button: 0, defaultPrevented: false, preventDefault: vi.fn(), stopPropagation: vi.fn() };
        onNavClick("/devices", onNavigate)(event as unknown as MouseEvent);
        expect(event.preventDefault).toHaveBeenCalled();
        expect(event.stopPropagation).toHaveBeenCalled();
        expect(onNavigate).toHaveBeenCalledWith("/devices");
    });
});
