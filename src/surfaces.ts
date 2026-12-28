// What the wood's things are made of, painted at build time: bark, grain, roof glints, and the forest floor's patches.
import { closed, f, lane, noise, use, type Path, type Point, type Rand } from "./shapes";

const FAR = 672;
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

type Spot = [x: number, t: number, size: number];
export interface Ground {
    path: Path;
    pond?: { x: number; y: number; rx: number };
    home?: { x: number };
    /** Where the near trunks stand, and the trees behind them that shed on the floor. */
    trunks: number[];
    trees: number[];
    west: number;
}
const DABS = 4;
const depth = (t: number) => ({ y: FAR + (NEAR - FAR) * t, s: 0.35 + 1.75 * t });
const soft = (id: string, colour: string, op: number) =>
    `<radialGradient id="${id}"><stop offset="0" style="stop-color:${colour}" stop-opacity="${op}"/><stop offset=".5" style="stop-color:${colour}" stop-opacity="${f(op * 0.7 * 10) / 10}"/><stop offset="1" style="stop-color:${colour}" stop-opacity="0"/></radialGradient>`;

export const groundDefs = (r: Rand): string =>
    soft("mossDab", "color-mix(in oklab, var(--moss), var(--grass-lit) 14%)", 0.8) +
    soft("snowDab", "var(--snow)", 0.62) +
    soft("earthDab", "var(--path)", 0.7) +
    soft("litterDab", "color-mix(in oklab, var(--bark), var(--path) 45%)", 0.6) +
    times(DABS, () => {
        const blob = (x: number, y: number, size: number, n: number) => {
            const worn = noise(r, n);
            return closed(
                times(n, (k): Point => {
                    const a = (k / n) * Math.PI * 2;
                    const reach = size * (0.8 + worn(k) * 0.24);
                    return [step(x + Math.cos(a) * 100 * reach, 2), step(y + Math.sin(a) * 24 * reach, 2)];
                }),
            );
        };
        // Smaller daubs round the rim, where the brush ran dry.
        return times(3, (k) => {
            const a = k * 2.1 + r();
            return blob(Math.cos(a) * 74, Math.sin(a) * 18, 0.26 + r() * 0.14, 5);
        }).reduce((all, d) => all + d, blob(0, 0, 0.92, 12));
    })
        .map((d, i) => `<symbol id="dab${i}" overflow="visible"><path d="${d}"/></symbol>`)
        .join("") +
    `<symbol id="litter" overflow="visible"><path d="${times(8, () => {
        const [x, y, a] = [(r() - 0.5) * 150, (r() - 0.5) * 32, r() * 3];
        const tip: Point = [x + Math.cos(a) * 11, y + Math.sin(a) * 4.6];
        return `M${pt([x, y])}Q${pt([x + 4, y - 4.6])} ${pt(tip)}Q${pt([x + 7, y + 3.6])} ${pt([x, y])}Z`;
    }).join("")}"/></symbol>`;

// The scene decides what lies where: snow in the open, moss by water and roots, litter under trees, earth where feet go.
export function forestFloor(r: Rand, g: Ground): { under: string; over: string } {
    const lay = (fill: string, spots: Spot[], cls = "") =>
        `<g fill="url(#${fill})"${cls}>${spots
            .map(([x, t, size], i) => {
                const { y, s } = depth(t);
                const k = step(s * size, 0.05);
                return use(`dab${i % DABS}`, step(x, 2), step(y, 2), r() < 0.5 ? -k : k, k);
            })
            .join("")}</g>`;
    const open = ([x, t]: Spot) => {
        const { x: cx, half } = lane(g.path, t);
        const { y, s } = depth(t);
        const wet = g.pond && Math.hypot((x - g.pond.x) / 1.2, (y - g.pond.y) * 4) < g.pond.rx;
        return !wet && (x < 0 || Math.abs(x - cx) > half + 70 * s);
    };
    const scatter = (n: number, from: number, to: number, size: number) =>
        times(n, (i): Spot => [
            from + ((i + r()) / n) * (to - from),
            0.07 + ((i * 0.618 + r() * 0.15) % 1) * 0.88,
            size * (0.7 + r() * 0.6),
        ]);
    const snow = [...scatter(14, 0, 1600, 1.3), ...scatter(11, -g.west, 0, 1.4)].filter(open);
    const { pond } = g;
    const damp = pond
        ? times(9, (i): Spot => {
              const a = (i / 9) * Math.PI * 2 + r() * 0.4;
              return [
                  pond.x + Math.cos(a) * pond.rx * 1.12,
                  (pond.y + Math.sin(a) * pond.rx * 0.27 - FAR) / (NEAR - FAR),
                  0.7 + r() * 0.3,
              ];
          })
        : [];
    const roots = g.trunks.flatMap((x) =>
        times(3, (i): Spot => [x + (i - 1) * 130, 0.8 + r() * 0.15, 0.7 + r() * 0.2]),
    );
    const moss = [
        ...damp,
        ...roots,
        ...g.trees.map((x): Spot => [x - 80, 0.12 + r() * 0.08, 0.9]),
        ...scatter(3, 0, 1600, 0.8),
        ...scatter(6, -g.west, 0, 0.9),
    ];
    const shed = [
        ...g.trees.map((x): Spot => [x, 0.09 + r() * 0.05, 1.5]),
        ...g.trunks.map((x): Spot => [x + (x < 800 ? 150 : -150), 0.6 + r() * 0.2, 0.9]),
        ...scatter(4, -g.west, 0, 1),
    ];
    // Earth spills past both edges of the path, and moss creeps back in over it.
    const edge = (n: number, reach: number, size: number) =>
        times(n, (i): Spot => {
            const t = 0.06 + ((i + r() * 0.8) / n) * 0.92;
            const { x, half } = lane(g.path, t);
            return [x + (i % 2 ? 1 : -1) * half * (reach + r() * 0.2), t, size * (0.8 + r() * 0.5)];
        });
    const yard = g.home ? times(4, (i): Spot => [g.home!.x - 70 + i * 62, 0.05 + r() * 0.05, 1.4]) : [];
    return {
        under: backed(
            lay("snowDab", snow, ' class="frost"') +
                glints(
                    snow.map(([x, t, size]) => [
                        step(x + (r() - 0.5) * 90 * size, 1),
                        step(depth(t).y + (r() - 0.6) * 14 * size, 1),
                    ]),
                    1.3,
                ) +
                lay("mossDab", moss) +
                lay("litterDab", shed) +
                `<g style="fill:color-mix(in oklab, var(--path), var(--bark-rim) 14%)" fill-opacity=".75">${shed
                    .map(([x, t, size]) => {
                        const { y, s } = depth(t);
                        return use("litter", step(x, 2), step(y, 2), step(s * size, 0.05), step(s * size, 0.05));
                    })
                    .join("")}</g>`,
        ),
        over: backed(lay("earthDab", [...yard, ...edge(10, 0.95, 0.5)]) + lay("mossDab", edge(8, 0.92, 0.32))),
    };
}
