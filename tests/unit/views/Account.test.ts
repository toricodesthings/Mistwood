import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ACCOUNT_PATHS } from "../../../worker/index";

vi.stubGlobal("location", { origin: "https://accounts.mistwood.link", href: "https://accounts.mistwood.link/" });
const { VIEWS, onNavClick } = await import("../../../src/views/Account");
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
