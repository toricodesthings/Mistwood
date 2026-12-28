import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOLLY, TALL, markBeyond, strip } from "../../src/crop";
import { flatOpacity } from "../../src/svg-path";
import { COMPOSITION, paint } from "../../src/wood";

const css = readFileSync(new URL("../../src/app.css", import.meta.url), "utf8");
const [left, right] = strip(0.2);
const pane = (body: string) => `<div class="layer" style="--d:0.2"><svg viewBox="0 0 1600 1000">${body}</svg></div>`;
const hidden = (body: string) => markBeyond(pane(body)).split("beyond").length - 1;

describe("scenery beyond a tall phone's screen", () => {
    it("uses the same screen shape and walk as the CSS", () => {
        const [, w, h] = css.match(/\(max-aspect-ratio: (\d+)\/(\d+)\) \{ \.beyond/)!;
        expect(Number(w) / Number(h)).toBe(TALL);
        expect(css).toContain(`--dolly: ${DOLLY};`);
        expect(css).toContain("@media (max-aspect-ratio: 3/4) { .wood { --home-x: 56cqw; } }");
        expect(css).toMatch(/@keyframes arrive-near \{\s*from \{ opacity: 0\.2; scale: 0\.8;/);
    });

    it("keeps both the opening view and the cottage door the walk ends at", () => {
        for (const d of [0.03, 0.2, 0.35]) {
            expect(strip(d)[0]).toBeLessThan(332);
            expect(strip(d)[1]).toBeGreaterThan(1080);
        }
    });

    it.each([
        ["circle", (x: number) => `<circle cx="${x}" cy="5" r="10"/>`],
        ["ellipse", (x: number) => `<ellipse cx="${x}" cy="5" rx="10" ry="2"/>`],
        ["rect", (x: number) => `<rect x="${x - 10}" y="0" width="20" height="5"/>`],
        ["polygon", (x: number) => `<polygon points="${x - 10},0 ${x + 10},0 ${x},9"/>`],
        ["path", (x: number) => `<path d="M${x - 10} 0h20v5l-20 1z"/>`],
        ["moved shape", (x: number) => `<circle r="5" transform="translate(${x} 0) scale(2)"/>`],
        ["shape in a moved group", (x: number) => `<g transform="matrix(2 0 0 2 ${x} 0)"><circle r="5"/><text/></g>`],
        [
            "copy",
            (x: number) =>
                `<defs><symbol id="a"><circle r="10"/></symbol></defs><use href="#a" transform="translate(${x} 0)"/>`,
        ],
    ])("hides a %s only once all of it is out of view", (_, at) => {
        expect(hidden(at(right + 11))).toBe(1);
        expect(hidden(at(right + 9))).toBe(0);
        expect(hidden(at(left - 11))).toBe(1);
        expect(hidden(at(left - 9))).toBe(0);
        expect(hidden(at(800))).toBe(0);
    });

    it("keeps what it can't measure, and shapes that others copy", () => {
        expect(hidden(`<text x="5000">a</text>`)).toBe(0);
        expect(hidden(`<path d="M5000 0A5 5 0 0 1 5010 0"/>`)).toBe(0);
        expect(hidden(`<circle r="1" transform="skewX(10) translate(5000 0)"/>`)).toBe(0);
        expect(hidden(`<path id="b" d="M5000 0h9"/><use href="#b" transform="translate(-4200 0)"/>`)).toBe(0);
    });

    it("only adds the mark, and still finds a good share of the wood to skip", () => {
        const wood = flatOpacity(paint(COMPOSITION));
        const marked = markBeyond(wood);
        expect(marked.replaceAll(' class="beyond"', "").replaceAll('class="beyond ', 'class="')).toBe(wood);
        expect(marked.split("beyond").length - 1).toBeGreaterThan(600);
    });
});
