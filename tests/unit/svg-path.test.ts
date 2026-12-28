import { describe, expect, it } from "vitest";
import { absolute, compactPaths, flatOpacity, relative, wholePixels } from "../../src/svg-path";
import { COMPOSITION, paint } from "../../src/wood";

const paths = (html: string) => [...html.matchAll(/\sd="([^"]*)"/g)].map((m) => m[1]);
// Every point of a path, at three decimals: finer than any the wood writes.
const points = (d: string) => absolute(d, 3)?.map((s) => `${s.cmd}${s.args.join(",")}`);

describe("relative", () => {
    it("keeps every point of every wood path exactly where it was", () => {
        const html = paint(COMPOSITION);
        const before = paths(html);
        const after = paths(compactPaths(html));
        expect(after).toHaveLength(before.length);
        for (let i = 0; i < before.length; i++) expect(points(after[i])).toEqual(points(before[i]));
        expect(after.join("").length).toBeLessThan(before.join("").length * 0.85);
    });

    it("handles implicit repeats, relative input, H/V, and drops separators only where a number already ends", () => {
        expect(relative("M10 20L30 40 50 60H100V0Z")).toBe("m10 20l20 20 20 20h50v-60z");
        expect(relative("M1.5 2.5Q3.5 4.5 5 6")).toBe("m1.5 2.5q2 2 3.5 3.5");
        expect(relative("M0 0L.5 .5 1 0")).toBe("m0 0l.5.5.5-.5");
        expect(relative("M100 200h-100")).toBe("m100 200h-100");
        expect(points(relative("M5 5l10 10m3 3l1 1Z"))).toEqual(points("M5 5L15 15M18 18L19 19Z"));
    });

    it("leaves paths it does not understand untouched", () => {
        expect(relative("M0 0A5 5 0 0 1 10 10")).toBe("M0 0A5 5 0 0 1 10 10");
        expect(relative("M0 0L1e-5 2")).toBe("M0 0L1e-5 2");
    });
});

describe("flatOpacity", () => {
    it("moves a shape's opacity onto its one paint", () => {
        expect(flatOpacity('<circle r="2" opacity=".5"/>')).toBe('<circle r="2" fill-opacity=".5"/>');
        expect(flatOpacity('<path d="M0 0" fill="none" stroke="red" opacity=".5"/>')).toBe(
            '<path d="M0 0" fill="none" stroke="red" stroke-opacity=".5"/>',
        );
    });

    it("leaves groups, animated shapes, and shapes that blend two paints or a filter alone", () => {
        for (const kept of [
            '<g opacity=".5">',
            '<use href="#a" opacity=".5"/>',
            '<path class="window" opacity=".5"/>',
            '<path stroke="red" opacity=".5"/>',
            '<path filter="url(#soft)" opacity=".5"/>',
            '<path fill-opacity=".2" opacity=".5"/>',
        ])
            expect(flatOpacity(kept)).toBe(kept);
    });
});

describe("wholePixels", () => {
    it("widens lines and dots thinner than a pixel, and fades them by as much", () => {
        expect(wholePixels('<path d="M0 0h9" stroke="red" stroke-opacity=".4" stroke-width=".525"/>')).toBe(
            '<path d="M0 0h9" stroke="red" stroke-opacity=".2" stroke-width="1.05"/>',
        );
        expect(wholePixels('<path d="M0 0h9" stroke="red" stroke-width=".525"/>')).toBe(
            '<path d="M0 0h9" stroke="red" stroke-width="1.05" stroke-opacity=".5"/>',
        );
        expect(wholePixels('<circle r="0.2625" fill-opacity=".8"/>')).toBe('<circle r="0.525" fill-opacity=".2"/>');
    });

    it("leaves none in the wood, and nothing wider changed", () => {
        const before = paint(COMPOSITION);
        const after = wholePixels(before);
        const placed = after.replace(/<symbol\b.*?<\/symbol>/gs, "");
        const widths = [...placed.matchAll(/<path\b[^>]*\sstroke-width="([\d.]+)"/g)].map((m) => Number(m[1]));
        expect(Math.min(...widths)).toBeGreaterThanOrEqual(1.05);
        expect(wholePixels(after)).toBe(after);
        const drawnLarger = '<symbol id="post"><path stroke-width="0.9"/></symbol>';
        expect(wholePixels(drawnLarger)).toBe(drawnLarger);
        expect(wholePixels('<path stroke-width="1.2" opacity=".5"/>')).toBe('<path stroke-width="1.2" opacity=".5"/>');
    });
});
