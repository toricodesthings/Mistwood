import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { compactPaths, flatOpacity } from "../../src/svg-path";
import { COMPOSITION, paint } from "../../src/wood";

describe("paint", () => {
    it("is deterministic for a seed", () => {
        expect(paint(COMPOSITION)).toBe(paint(COMPOSITION));
    });

    it("keeps the base pine and trunk layout unchanged when optics is enabled", () => {
        const base = paint({ ...COMPOSITION, optics: false });
        const withOptics = paint({ ...COMPOSITION, optics: true });
        const pines = (html: string) => html.match(/<use href="#(?:far|back|mid)\d+"[^>]*>/g) ?? [];
        const baseTrunks = [...base.matchAll(/<polygon fill="url\(#bark[LR]\)" points="([^"]+)"\/>/g)].map((m) => m[1]);
        const opticTrunks = [...withOptics.matchAll(/<polygon fill="url\(#cyl[LR]\)" points="([^"]+)"\/>/g)].map(
            (m) => m[1],
        );
        expect(pines(base).length).toBeGreaterThan(20);
        expect(pines(withOptics)).toEqual(pines(base));
        expect(baseTrunks.length).toBe(COMPOSITION.trunks!.length);
        expect(opticTrunks.length).toBe(COMPOSITION.trunks!.length);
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

    it("stays within the scene's size and filter budgets", () => {
        const html = flatOpacity(compactPaths(paint(COMPOSITION)));
        const gzipAt131 = 114_378;
        expect(gzipSync(html, { level: 9 }).length).toBeLessThanOrEqual(gzipAt131 * 1.15);
        expect(html.split('filter="url(').length - 1).toBeLessThanOrEqual(18);
    });

    it("never leaves a shape's opacity to a paint it inherits", () => {
        const html = paint(COMPOSITION);
        const groups = [...html.matchAll(/<g [^>]*(?:stroke=|fill="none")[^>]*>([^]*?)<\/g>/g)].map((m) => m[1]);
        const shapes = groups.flatMap((g) => g.match(/<(?:path|circle|ellipse|rect|polygon)\b[^>]*>/g) ?? []);
        expect(shapes.filter((s) => / opacity=/.test(s))).toEqual([]);
    });

    it("never stands two copies of the same pine side by side", () => {
        const bands = [...paint(COMPOSITION).matchAll(/(?:<use href="#(?:far|back|mid)\d+"[^>]*>){2,}/g)].map(
            ([band]) =>
                [...band.matchAll(/#(\w+)" transform="matrix\(\S+ 0 0 \S+ (\S+) /g)]
                    .map(([, id, x]) => ({ id, x: Number(x) }))
                    .sort((a, b) => a.x - b.x),
        );
        expect(bands.length).toBe(3);
        for (const band of bands)
            for (let i = 1; i < band.length; i++) expect(band[i].id === band[i - 1].id, `x=${band[i].x}`).toBe(false);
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
            "floor shade",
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

    it("hangs two lanterns in each near tree, and draws every shape it places", () => {
        const out = paint(COMPOSITION);
        const pane = (cls: string) => out.slice(out.indexOf(cls)).split('<div class="layer')[0];
        const hanging = (cls: string) => pane(cls).split("url(#hearthCore)").length - 1;
        expect([hanging("near trunk-l"), hanging("near trunk-r"), hanging("near canopy")]).toEqual([2, 2, 0]);
        const ids = new Set([...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
        expect([...out.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter((id) => !ids.has(id))).toEqual([]);
        expect([...out.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]).filter((id) => !ids.has(id))).toEqual([]);
        expect(out).not.toMatch(/NaN|undefined/);
    });

    it("lets every lantern light something that stands near it", () => {
        const out = paint(COMPOSITION);
        const lanterns = [...out.matchAll(/<radialGradient id="((?:lit(?!ter)|hung)[^"]+)"/g)].map((m) => m[1]);
        expect(lanterns.length).toBe(12);
        expect(lanterns.filter((id) => !id.startsWith("litboat") && !out.includes(`url(#${id})`))).toEqual([]);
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
        expect([spans("snowfall mid"), spans("snowfall near")]).toEqual([5, 2]);
        expect([spans("motes far"), spans("motes mid"), spans("motes near")]).toEqual([20, 10, 3]);
    });
});
