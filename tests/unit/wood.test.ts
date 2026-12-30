import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { compactPaths, flatOpacity } from "../../src/svg-path";
import { COMPOSITION, paint } from "../../src/wood";

const TREES = "far|back|mid|spire|fir|snag";
// Every tree of one midwood kind in the band that stands nearest, left to right: its species is its id without the number.
const midwood = () => {
    const [near] = [
        ...paint(COMPOSITION).matchAll(new RegExp(`(?:<use href="#(?:${TREES})\\d+"[^>]*>){2,}`, "g")),
    ].slice(-1);
    return [...near[0].matchAll(/#([a-z]+)\d+" transform="matrix\((\S+) 0 0 (\S+) (\S+) (\S+)\)/g)]
        .map(([, species, , sy, x, y]) => ({ species, h: Number(sy) * 100, x: Number(x), y: Number(y) }))
        .sort((a, b) => a.x - b.x);
};

describe("paint", () => {
    it("is deterministic for a seed", () => {
        expect(paint(COMPOSITION)).toBe(paint(COMPOSITION));
    });

    it("keeps the base pine and trunk layout unchanged when optics is enabled", () => {
        const base = paint({ ...COMPOSITION, optics: false });
        const withOptics = paint({ ...COMPOSITION, optics: true });
        const pines = (html: string) => html.match(new RegExp(`<use href="#(?:${TREES})\\d+"[^>]*>`, "g")) ?? [];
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
        const bands = [
            ...paint(COMPOSITION).matchAll(new RegExp(`(?:<use href="#(?:${TREES})\\d+"[^>]*>){2,}`, "g")),
        ].map(([band]) =>
            [...band.matchAll(/#(\w+)" transform="matrix\(\S+ 0 0 \S+ (\S+) /g)]
                .map(([, id, x]) => ({ id, x: Number(x) }))
                .sort((a, b) => a.x - b.x),
        );
        expect(bands.length).toBe(3);
        for (const band of bands)
            for (let i = 1; i < band.length; i++) expect(band[i].id === band[i - 1].id, `x=${band[i].x}`).toBe(false);
    });

    it("mixes the midwood: neighbours differ in species or clearly in height", () => {
        const alike = midwood().flatMap((t, i, all) => {
            const next = all[i + 1];
            const same = next?.species === t.species && Math.max(t.h, next.h) / Math.min(t.h, next.h) < 1.25;
            return same ? [`${t.species} x=${t.x} beside x=${next.x}`] : [];
        });
        expect(alike).toEqual([]);
    });

    it("stands the midwood in uneven clumps with real gaps, on staggered ground", () => {
        // Right of the cottage and its elder tree, where no clearing widens a gap.
        const row = midwood().filter((t) => t.x > 480 && t.x < 1600);
        const gaps = row.slice(1).map((t, i) => t.x - row[i].x);
        const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
        const spread = Math.sqrt(gaps.reduce((sum, g) => sum + (g - mean) ** 2, 0) / gaps.length) / mean;
        expect(spread).toBeGreaterThan(0.45);
        expect(gaps.filter((g) => g > mean * 1.6).length).toBeGreaterThanOrEqual(2);
        const levels = new Map<number, number>();
        for (const { y } of row) levels.set(Math.round(y / 20), (levels.get(Math.round(y / 20)) ?? 0) + 1);
        expect([...levels.values()].filter((n) => n >= 3).length).toBeGreaterThanOrEqual(3);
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
        expect(lanterns.length).toBe(9);
        expect(lanterns.filter((id) => !id.startsWith("litboat") && !out.includes(`url(#${id})`))).toEqual([]);
    });

    it("never lets two pools of lantern light overlap on the ground", () => {
        const pools = [
            ...paint(COMPOSITION).matchAll(
                /<ellipse (?:class="hearth-glow" )?cx="(\S+)" cy="(\S+)" rx="(\S+)" ry="(\S+)" fill="url\(#(?:lamp|hearthGlow)\)" fill-opacity/g,
            ),
        ].map((m) => m.slice(1).map(Number));
        // Two path lamps, the leaf boat, and the cottage's own.
        expect(pools.length).toBe(4);
        const boxesMeet = ([x, y, rx, ry]: number[], [x2, y2, rx2, ry2]: number[]) =>
            Math.abs(x - x2) < rx + rx2 && Math.abs(y - y2) < ry + ry2;
        expect(pools.flatMap((a, i) => pools.slice(i + 1).filter((b) => boxesMeet(a, b)))).toEqual([]);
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
        const spans = (cls: string) => {
            const start = out.indexOf(`class="layer ${cls}"`);
            const openEnd = out.indexOf(">", start);
            const close = out.indexOf("</div>", openEnd);
            return out.slice(openEnd + 1, close).split("<span").length - 1;
        };
        expect([spans("snowfall mid"), spans("snowfall near")]).toEqual([5, 2]);
        expect([spans("motes far"), spans("motes mid"), spans("motes near")]).toEqual([20, 10, 3]);
    });

    it("keeps the count of elements that loop forever in budget", () => {
        const css = readFileSync("src/app.css", "utf8");
        const loops = [...css.matchAll(/\n\s*((?:\.[\w-]+ ?)+) \{[^}]*animation:[^;}]*infinite/g)].map((m) =>
            [...m[1].matchAll(/\.([\w-]+)/g)].map((c) => c[1]).filter((c) => c !== "optics"),
        );
        expect(loops).toContainEqual(["star", "tw"]);
        const looping = [...paint(COMPOSITION).matchAll(/ class="([^"]+)"/g)].filter((m) =>
            loops.some((need) => need.every((c) => m[1].split(" ").includes(c))),
        );
        expect(looping.length).toBeLessThanOrEqual(116);
    });
});
