// What the wood's things are made of, painted at build time: bark, grain, roof glints, and the forest floor's patches.
import { closed, f, lane, noise, use, type Path, type Point, type Rand } from "./shapes";

const FAR = 672;
const NEAR = 1000;
const times = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i));
const pt = ([x, y]: Point) => `${f(x)} ${f(y)}`;
export type Box = [x: number, y: number, width: number, height: number];
const FLOOR: Box = [-1200, 640, 2800, 360];
// Chrome gives scattered pieces a layer each unless they share a backing that covers them all. It rasters every tile the
// backing touches, so fit the box to the group. In the floor's own colour, or a few stacked backings draw a line at their edge.
export const backed = (body: string, [x, y, width, height]: Box = FLOOR) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="var(--floor)" fill-opacity=".004"/>${body}`;
// Coarse steps no eye can tell apart, so the page compresses them to almost nothing.
const step = (n: number, by: number) => Math.round(n / by) * by;

// One brush stroke: it swells in the middle and lifts to nothing at both ends.
const stroke = (a: Point, bend: Point, b: Point, w: number) =>
    `M${pt(a)}Q${pt([bend[0] - w, bend[1]])} ${pt(b)}Q${pt([bend[0] + w, bend[1]])} ${pt(a)}Z`;
// Specks of light: round-capped dots, each two numbers and a width.
const specks = (at: Point[]) => at.map((p) => `M${pt(p)}h.1`).join("");

// A low bump's two edges, light on top toward the moon and dark underneath. Half-width w; `lit` leans the crest.
const crescent = ([x, y, w]: Bump, lit: number, up: 1 | -1) => {
    const bend = (k: number) => pt([x + up * lit * w * 0.3, y - up * w * k]);
    return `M${pt([x - w, y])}Q${bend(0.56)} ${pt([x + w, y])}Q${bend(0.3)} ${pt([x - w, y])}Z`;
};
export type Bump = [x: number, y: number, w: number];
/** Bumps worn into flat ground, painted as the light and dark edges a normal map would give them. */
export const relief = (bumps: Bump[], lit: number, glow = 0.2): string =>
    `<path d="${bumps.map((b) => crescent(b, lit, -1)).join("")}" fill="var(--shadow-scene)" fill-opacity=".42"/>` +
    `<path d="${bumps.map((b) => crescent(b, lit, 1)).join("")}" fill="var(--bark-rim)" fill-opacity="${glow}"/>`;

/** Clods and small stones trodden into the path. */
export const clods = (r: Rand, path: Path, n: number): Bump[] =>
    times(n, (i): Bump => {
        const t = 0.1 + ((i + r()) / n) * 0.88;
        const { x, half } = lane(path, t);
        return [step(x + (r() * 2 - 1) * half * 0.72, 1), step(depth(t).y, 1), (2 + r() * 4.5) * depth(t).s];
    });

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
            if (u < 0.7 && r() < 0.62)
                plates += `M${pt(at(y - 24, 0.18))}Q${pt(at(mid, 0.18))} ${pt(at(end + 24, 0.18))}`;
            y = end - 26 - r() * 95;
        }
    }
    const plate = (dx: number, colour: string, w: number, op: number) =>
        `<path d="${plates}" fill="none" stroke="var(--${colour})" stroke-width="${w}" stroke-linecap="round" stroke-opacity="${op}"${dx ? ` transform="translate(${dx} 0)"` : ""}/>`;
    return (
        plate(-lit * 5, "shadow-scene", 2.4, 0.34) +
        plate(0, "bark-rim", 11, 0.06) +
        plate(lit * 4.8, "bark-rim", 1.4, 0.24) +
        `<path d="${grooves}" fill="var(--bark-rim)" fill-opacity=".24" transform="translate(${-lit * 1.7} 0)"/>` +
        `<path d="${grooves}" fill="var(--shadow-scene)" fill-opacity=".46"/>`
    );
}

/** The same grooves on a midwood tree, too far off for more than a few faint ones. */
export const farBark = (lean: number, w: number): string => {
    const grooves = [-0.6, -0.15, 0.2]
        .map((u, i) => {
            const at = (y: number): Point => [Math.max(0, -y - 20) * Math.tan(lean) + u * w, y];
            return stroke(at(-4 - i * 9), at(-30 - i * 8), at(-58 - i * 9), 1);
        })
        .join("");
    return `<path d="${grooves}" fill="var(--bark-rim)" fill-opacity=".07" transform="translate(-.8 0)"/><path d="${grooves}" fill="var(--shadow-scene)" fill-opacity=".28"/>`;
};

/** Grain along a wall of logs: `at` maps along (0..1) and up (0..22) the wall to the frame. */
export function grain(r: Rand, at: (u: number, v: number) => Point, n: number, w: number, glow: number): string {
    const lines = times(n, (i) => {
        const u = 0.03 + r() * 0.75;
        const v = 2.2 + (i % 6) * 3.6 + (r() - 0.5) * 1.4;
        return `M${pt(at(u, v))}L${pt(at(u + 0.08 + r() * 0.12, v))}`;
    }).join("");
    return (
        `<path d="${lines}" stroke="var(--shadow-scene)" stroke-width="${f(w)}" stroke-linecap="round" stroke-opacity=".4" transform="translate(0 ${f(w)})"/>` +
        `<path d="${lines}" stroke="var(--bark-rim)" stroke-width="${f(w)}" stroke-linecap="round" stroke-opacity="${glow}"/>`
    );
}

/** Soft mottling on a stone's face, and moss in its lee, in the same ten units to the radius as the stone itself. */
export function weathered(r: Rand, lit: number): string {
    const fleck = (x: number, y: number, w: number) =>
        closed(
            times(5, (i): Point => [x + Math.cos(i * 1.26) * w * (0.8 + r() * 0.5), y + Math.sin(i * 1.26) * w * 0.55]),
        );
    const mottle = times(3, (i) => fleck((i - 1) * 5 + lit * 1.5, (i % 2) * 2.6 - 0.5, 1.6 + r() * 1.2)).join("");
    const moss = times(3, (i) => fleck(-lit * (3 + i * 2.6), 3 - i * 1.5, 2.6 - i * 0.7 + r() * 0.4)).join("");
    return `<symbol id="wear" overflow="visible"><path d="${mottle}" fill="var(--shadow-scene)" fill-opacity=".42" transform="translate(${-lit * 0.6} .6)"/><path d="${mottle}" fill="var(--bark-rim)" fill-opacity=".2"/><path d="${moss}" fill="var(--moss)" fill-opacity=".55"/></symbol>`;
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
    `<radialGradient id="${id}"><stop offset="0" style="stop-color:${colour}" stop-opacity="${op}"/><stop offset=".55" style="stop-color:${colour}" stop-opacity="${f(op * 0.7 * 10) / 10}"/><stop offset="1" style="stop-color:${colour}" stop-opacity="0"/></radialGradient>`;

export const groundDefs = (r: Rand): string =>
    soft("mossDab", "color-mix(in oklab, var(--moss), var(--grass-lit) 14%)", 0.6) +
    soft("snowDab", "var(--snow)", 0.13) +
    soft("earthDab", "var(--path)", 0.52) +
    soft("litterDab", "color-mix(in oklab, var(--bark), var(--path) 45%)", 0.46) +
    // Overlapping daubs, each soft to its own edge, so a patch is irregular and never has an outline.
    times(DABS, (i) => {
        const daub = (x: number, y: number, rx: number) =>
            `<ellipse cx="${step(x, 2)}" cy="${step(y, 1)}" rx="${step(rx, 2)}" ry="${step(rx * 0.23, 1)}"/>`;
        const rim = times(4, (k) => {
            const a = k * 1.57 + r();
            return daub(Math.cos(a) * 58, Math.sin(a) * 11, 34 + r() * 26);
        }).join("");
        return `<symbol id="dab${i}" overflow="visible">${daub(0, 0, 78)}${rim}</symbol>`;
    }).join("") +
    `<symbol id="litter" overflow="visible"><path d="${times(8, () => {
        const [x, y, a] = [(r() - 0.5) * 150, (r() - 0.5) * 32, r() * 3];
        const tip: Point = [x + Math.cos(a) * 11, y + Math.sin(a) * 4.6];
        return `M${pt([x, y])}Q${pt([x + 4, y - 4.6])} ${pt(tip)}Q${pt([x + 7, y + 3.6])} ${pt([x, y])}Z`;
    }).join("")}"/></symbol>`;

// The scene decides what lies where: snow in the open, moss by water and roots, litter under trees, earth where feet go.
export function forestFloor(r: Rand, g: Ground): { under: string; over: string } {
    // Two in three patches show. The rest still draw, so those that stay keep their places.
    const thinned = (_: unknown, i: number) => i % 3 !== 1;
    const lay = (fill: string, spots: Spot[], shown: typeof thinned = () => true, cls = "") =>
        `<g fill="url(#${fill})"${cls}>${spots
            .map(([x, t, size], i) => {
                const { y, s } = depth(t);
                const k = step(s * size, 0.05);
                return use(`dab${i % DABS}`, step(x, 2), step(y, 2), r() < 0.5 ? -k : k, k);
            })
            .filter(shown)
            .join("")}</g>`;
    const open = ([x, t]: Spot) => {
        const { x: cx, half } = lane(g.path, t);
        const { y, s } = depth(t);
        const wet = g.pond && Math.hypot((x - g.pond.x) / 1.2, (y - g.pond.y) * 4) < g.pond.rx;
        const swept = g.home && t < 0.35 && Math.abs(x - g.home.x - 40) < 280;
        return !wet && !swept && (x < 0 || Math.abs(x - cx) > half + 70 * s);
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
            const t = 0.06 + Math.min(1, (i + r() * 1.8) / n) * 0.92;
            const { x, half } = lane(g.path, t);
            const side = r() < 0.5 ? 1 : -1;
            return [x + side * half * (reach - 0.1 + r() * 0.35), t, size * (0.6 + r() * 1.1)];
        });
    const yard = g.home ? times(4, (i): Spot => [g.home!.x - 70 + i * 62, 0.05 + r() * 0.05, 1.4]) : [];
    return {
        under: backed(
            lay("snowDab", snow, thinned, ' class="frost"') +
                glints(
                    snow
                        .map(([x, t, size]): Point => [
                            step(x + (r() - 0.5) * 90 * size, 1),
                            step(depth(t).y + (r() - 0.6) * 14 * size, 1),
                        ])
                        .filter(thinned),
                    1.3,
                ) +
                lay("mossDab", moss, thinned) +
                lay("litterDab", shed, thinned) +
                `<g style="fill:color-mix(in oklab, var(--path), var(--bark-rim) 14%)" fill-opacity=".6">${shed
                    .filter(thinned)
                    .map(([x, t, size]) => {
                        const { y, s } = depth(t);
                        return use("litter", step(x, 2), step(y, 2), step(s * size, 0.05), step(s * size, 0.05));
                    })
                    .join("")}</g>`,
        ),
        over: backed(lay("earthDab", [...yard, ...edge(10, 0.95, 0.5)]) + lay("mossDab", edge(8, 0.92, 0.32))),
    };
}
