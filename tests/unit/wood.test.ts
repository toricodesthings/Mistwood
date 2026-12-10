import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMPOSITION, paint } from "../../src/wood";

describe("paint", () => {
    it("is deterministic for a seed", () => {
        expect(paint(COMPOSITION)).toBe(paint(COMPOSITION));
    });

    it("keeps the base pine and trunk layout unchanged when optics is enabled", () => {
        const base = paint({ ...COMPOSITION, optics: false });
        const withOptics = paint({ ...COMPOSITION, optics: true });
        const pinePaths = [...base.matchAll(/<path d="([^"]+)"\/>/g)].map((m) => m[1]);
        const baseTrunks = [...base.matchAll(/<polygon fill="url\(#bark[LR]\)" points="([^"]+)"\/>/g)].map((m) => m[1]);
        const opticTrunks = [...withOptics.matchAll(/<polygon fill="url\(#cyl[LR]\)" points="([^"]+)"\/>/g)].map(
            (m) => m[1],
        );
        expect(pinePaths.length).toBeGreaterThan(20);
        expect(baseTrunks.length).toBe(COMPOSITION.trunks!.length);
        expect(opticTrunks.length).toBe(COMPOSITION.trunks!.length);
        for (const d of pinePaths) expect(withOptics).toContain(`d="${d}"`);
        for (let i = 0; i < baseTrunks.length; i++) {
            const basePts = baseTrunks[i].split(" ").map((p) => p.split(",").map(Number));
            const opticPts = opticTrunks[i].split(" ").map((p) => p.split(",").map(Number));
            expect(opticPts.length).toBe(basePts.length);
            for (let j = 0; j < basePts.length; j++) {
                expect(opticPts[j][1]).toBe(basePts[j][1]);
                expect(Math.abs(opticPts[j][0] - basePts[j][0])).toBeLessThanOrEqual(3);
            }
        }
    });

    it("contains no third-party http URLs", () => {
        const out = paint(COMPOSITION);
        const urls = [...out.matchAll(/https?:\/\/[^\s"'<>]+/g)].map((m) => m[0]);
        expect(urls.filter((u) => u !== "http://www.w3.org/2000/svg")).toEqual([]);
    });

    it("renders the SVG depth layers and three fog bands in order", () => {
        const out = paint(COMPOSITION);
        const order = [...out.matchAll(/class="(?:layer ([^"]+)|fog ([^"]+))"/g)].map((m) => m[1] ?? m[2]);
        expect(order).toEqual([
            "sky",
            "stars",
            "ridge",
            "fog-far",
            "midwood",
            "motes far",
            "fog-mid",
            "floor",
            "floor glow",
            "motes mid",
            "snowfall mid",
            "near trunk-l",
            "near trunk-r",
            "near canopy",
            "motes near",
            "snowfall near",
            "fog-near",
        ]);
    });

    it("animates transforms only on HTML elements", () => {
        const css = readFileSync("src/app.css", "utf8");
        const moving = new Set(
            [...css.matchAll(/@keyframes ([\w-]+) \{([^@]*?)\n\}/g)]
                .filter(([, , body]) => /\b(translate|rotate|scale|transform):/.test(body))
                .map((m) => m[1]),
        );
        const classes = new Set(
            [...css.matchAll(/\n([^{}\n]+) \{[^}]*?animation:\s*([\w-]+)/g)]
                .filter((m) => moving.has(m[2]))
                .flatMap((m) => [...m[1].matchAll(/\.([\w-]+)/g)].map((c) => c[1])),
        );
        expect(classes.has("leaf")).toBe(true);
        const bad = [...paint(COMPOSITION).matchAll(/<(?!div|span)(\w+)[^>]*class="([^"]+)"/g)].filter((m) =>
            m[2].split(" ").some((c) => classes.has(c)),
        );
        expect(bad.map((m) => m[0])).toEqual([]);
    });

    it("keeps the snow and motes light", () => {
        const out = paint(COMPOSITION);
        const spans = (cls: string) =>
            out.match(new RegExp(`class="layer ${cls}"[^>]*>(.*?)</div>`))![1].split("<span").length - 1;
        expect([spans("snowfall mid"), spans("snowfall near")]).toEqual([12, 2]);
        expect([spans("motes far"), spans("motes mid"), spans("motes near")]).toEqual([16, 8, 2]);
    });
});
