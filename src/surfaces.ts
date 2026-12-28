// What the wood's things are made of, painted at build time: bark, grain, roof glints, and stone wear.
import { closed, f, noise, type Point, type Rand } from "./shapes";

const NEAR = 1000;
const times = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i));
const pt = ([x, y]: Point) => `${f(x)} ${f(y)}`;
type Box = [x: number, y: number, width: number, height: number];
const FLOOR: Box = [-1200, 640, 2800, 360];
// Chrome gives scattered pieces a layer each unless they share a backing that covers them all. It rasters every tile the
// backing touches, so fit the box to the group.
export const backed = (body: string, [x, y, width, height]: Box = FLOOR) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill-opacity=".004"/>${body}`;
// Coarse steps no eye can tell apart, so the page compresses them to almost nothing.
const step = (n: number, by: number) => Math.round(n / by) * by;

// One brush stroke: it swells in the middle and lifts to nothing at both ends.
const stroke = (a: Point, bend: Point, b: Point, w: number) =>
    `M${pt(a)}Q${pt([bend[0] - w, bend[1]])} ${pt(b)}Q${pt([bend[0] + w, bend[1]])} ${pt(a)}Z`;
// Specks of light: round-capped dots, each two numbers and a width.
const specks = (at: Point[]) => at.map((p) => `M${pt(p)}h.1`).join("");

/** A trunk's centre and half-width at height y. */
export type Spine = (y: number) => [x: number, half: number];

// Broken grooves that follow the trunk's own curve, each with a lip that catches the light on its far side, and soft plates between.
export function bark(r: Rand, spine: Spine, lit: number): string {
    let grooves = "";
    let plates = "";
    for (const u of [-0.74, -0.38, 0.02, 0.4, 0.76]) {
        const wander = noise(r);
        const at = (y: number, du = 0): Point => {
            const [x, half] = spine(y);
            return [Math.round(x + (u + du + wander(y / 75) * 0.15) * half), Math.round(y)];
        };
        for (let y = NEAR + 20 - r() * 160; y > -20;) {
            const len = 85 + r() * 140;
            const [mid, end] = [y - len * (0.35 + r() * 0.3), y - len];
            grooves += stroke(at(y), at(mid), at(end), step(1.6 + r() * 2.6, 1));
            if (u < 0.7 && r() < 0.4)
                plates += stroke(at(y - 10, 0.16), at(mid, 0.16), at(end + 10, 0.16), step(8 + r() * 6, 1));
            y = end - 26 - r() * 95;
        }
    }
    return (
        `<path d="${plates}" fill="var(--bark-rim)" fill-opacity=".07"/><path d="${grooves}" fill="var(--bark-rim)" fill-opacity=".13" transform="translate(${-lit * 1.6} 0)"/>` +
        `<path d="${grooves}" fill="var(--shadow-scene)" fill-opacity=".46"/>`
    );
}

/** The same grooves on a midwood tree, too far off for more than a few faint ones. */
export const farBark = (lean: number, w: number): string =>
    `<path d="${[-0.6, -0.15, 0.2]
        .map((u, i) => {
            const at = (y: number): Point => [Math.max(0, -y - 20) * Math.tan(lean) + u * w, y];
            return stroke(at(-4 - i * 9), at(-30 - i * 8), at(-58 - i * 9), 1);
        })
        .join("")}" fill="var(--shadow-scene)" fill-opacity=".28"/>`;

/** Grain along a wall of logs: `at` maps along (0..1) and up (0..22) the wall to the frame. */
export function grain(r: Rand, at: (u: number, v: number) => Point, n: number, w: number): string {
    const lines = times(n, (i) => {
        const u = 0.03 + r() * 0.75;
        const v = 2.2 + (i % 6) * 3.6 + (r() - 0.5) * 1.4;
        return `M${pt(at(u, v))}L${pt(at(u + 0.08 + r() * 0.12, v))}`;
    }).join("");
    return `<path d="${lines}" stroke="var(--bark-rim)" stroke-width="${f(w)}" stroke-linecap="round" stroke-opacity=".2"/>`;
}

/** Soft mottling on a stone's face, and moss in its lee, in the same ten units to the radius as the stone itself. */
export function weathered(r: Rand, lit: number): string {
    const fleck = (x: number, y: number, w: number) =>
        closed(
            times(5, (i): Point => [x + Math.cos(i * 1.26) * w * (0.8 + r() * 0.5), y + Math.sin(i * 1.26) * w * 0.55]),
        );
    const mottle = times(3, (i) => fleck((i - 1) * 5 + lit * 1.5, (i % 2) * 2.6 - 0.5, 1.6 + r() * 1.2)).join("");
    const moss = times(3, (i) => fleck(-lit * (2.8 + i * 2.8), 3.4 - i * 1.3, 1.5 + r() * 0.9)).join("");
    return `<symbol id="wear" overflow="visible"><path d="${mottle}" fill="var(--bark-rim)" fill-opacity=".13"/><path d="${moss}" fill="var(--moss)" fill-opacity=".8"/></symbol>`;
}

/** Sparse moonlit glints. Snow only: first light has none. */
export const glints = (at: Point[], w: number): string =>
    `<path class="frost" d="${specks(at)}" stroke="var(--moon)" stroke-width="${f(w)}" stroke-linecap="round"/>`;
