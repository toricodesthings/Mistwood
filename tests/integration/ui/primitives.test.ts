import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const kit = new URL("../../../developer-docs/design/wireframes/app-kit/", import.meta.url);
const read = (url: URL | string) => readFileSync(url, "utf8");
const names = (source: string, pattern: RegExp) => [...source.matchAll(pattern)].map((match) => match[1]);

// developer-docs/ is git-ignored, so a fresh clone has no kit to check.
describe.skipIf(!existsSync(kit))("wireframe app-kit", () => {
    const catalogue = existsSync(kit) ? read(new URL("components.tsx", kit)) : "";

    it("shows every primitive and shared component", () => {
        const components = (dir: string) =>
            readdirSync(new URL(dir, import.meta.url))
                .filter((file) => file.endsWith(".tsx"))
                .map((file) => file.replace(".tsx", ""));
        const primitives = components("../../../src/ui/primitives/");
        const shared = components("../../../src/ui/");
        for (const name of [...primitives, ...shared].filter((n) => n !== "Tooltip")) {
            expect(catalogue, name).toContain(name);
        }
    });

    it("lists every icon", () => {
        const icons = read(new URL("../../../src/ui/Icon.tsx", import.meta.url));
        const start = icons.indexOf("type IconName");
        const union = icons.slice(start, icons.indexOf(";", start));
        const declared = names(union, /"(\w+)"/g).sort();
        const listed = names(
            catalogue.slice(catalogue.indexOf("const ICONS"), catalogue.indexOf("];")),
            /"(\w+)"/g,
        ).sort();
        expect(listed).toEqual(declared);
    });

    it("keeps no copy of the app's tokens or icons", () => {
        expect(read(new URL("kit.css", kit))).not.toMatch(/--[a-z-]+\s*:/);
        for (const file of readdirSync(kit).filter((f) => /\.(ts|tsx)$/.test(f))) {
            expect(read(new URL(file, kit)), file).not.toMatch(/<path\b/);
        }
    });
});
