// Build-time geometry for the wood: seeded noise, soft outlines, and the few variants every pine, tuft, stone and drift reuses.

export type Rand = () => number;
export type Point = [x: number, y: number];

// How a conifer grows: its tiers (and how many more it may have), how wide its crown starts, how far a tier hangs over the
// next, how uneven its boughs are, and how its hem hangs and lifts.
interface Habit {
    tiers: number;
    more: number;
    crown: number;
    deep: number;
    ragged: number;
    hem: number;
    droop: number;
    lift: number;
    /** How far down the last tier starts, how unevenly the tiers are set, and a trunk that shows between them. */
    reach?: number;
    uneven?: number;
    bole?: boolean;
}
const PINE: Habit = { tiers: 4, more: 2, crown: 0.36, deep: 1, ragged: 0.2, hem: 6, droop: 0.06, lift: 0.24 };
const SLIM = 0.86;
// Narrow and shaggy, many short tiers hanging close.
const SPIRE: Habit = {
    tiers: 8,
    more: 3,
    crown: 0.42,
    deep: 1.3,
    ragged: 0.5,
    hem: 3,
    droop: 0.16,
    lift: 0.04,
    reach: 88,
    uneven: 0.5,
    bole: true,
};
// Old and broad, its shelves worn uneven and set apart, so the trunk shows between them.
const FIR: Habit = {
    tiers: 6,
    more: 2,
    crown: 0.34,
    deep: 1.12,
    ragged: 0.95,
    hem: 5,
    droop: 0.2,
    lift: 0.1,
    reach: 88,
    uneven: 0.9,
    bole: true,
};
const BOUGH = { spread: 0.72, levels: 3 };
export const BOUGH_LIFT = 0.42;
const LEAF = { size: 0.82, flat: 0.62, tooth: 8.5, point: 0.7 };
// How far wind and wear push an outline: broad on the ridge, fine on bark and stone.
export const ROUGH = { ridge: 20, bark: 2.8, ground: 1.2 };

export const f = (n: number): number => Math.round(n * 10) / 10;
const at = ([x, y]: Point): string => `${f(x)} ${f(y)}`;
const range = <T>(n: number, fn: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => fn(i));

export function rng(seed: number): () => number {
    return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export interface Path {
    from: number;
    to: number;
}
// The path's centre and half-width at t, from the cottage door (0) to the viewer's feet (1), across a 1600-wide frame.
export function lane({ from, to }: Path, t: number): { x: number; half: number } {
    return { x: to * 1600 + (from * 1600 - to * 1600) * t ** 1.4, half: 6 + 254 * t ** 1.5 };
}

// Smooth value noise in -1..1 with one bump per unit of t; `period` makes it close on itself.
export function noise(r: Rand, period = 64): (t: number) => number {
    const v = range(period, () => r() * 2 - 1);
    return (t) => {
        const i = Math.floor(t);
        const u = t - i;
        const at0 = (k: number) => v[((k % period) + period) % period];
        return at0(i) + (at0(i + 1) - at0(i)) * u * u * (3 - 2 * u);
    };
}

const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// A soft curve through the middle of each side, so noisy points never read as corners.
export const closed = (p: Point[]): string =>
    `M${at(mid(p[p.length - 1], p[0]))}${p.map((q, k) => `Q${at(q)} ${at(mid(q, p[(k + 1) % p.length]))}`).join("")}Z`;
export const open = (p: Point[]): string =>
    `${at(p[0])}${p
        .slice(1, -1)
        .map((q, k) => `Q${at(q)} ${at(k === p.length - 3 ? p[p.length - 1] : mid(q, p[k + 2]))}`)
        .join("")}`;

export const cubic = (a: Point, b: Point, c: Point, d: Point, n: number): Point[] =>
    range(n + 1, (i) => {
        const t = i / n;
        const u = 1 - t;
        const k = (j: 0 | 1) => u ** 3 * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t ** 3 * d[j];
        return [k(0), k(1)];
    });

const short = (n: number) => String(Math.round(n * 1000) / 1000).replace(/^(-?)0\./, "$1.");
export const use = (id: string, x: number, y: number, sx: number, sy: number, attrs = ""): string =>
    `<use href="#${id}" transform="matrix(${short(sx)} 0 0 ${short(sy)} ${f(x)} ${f(y)})"${attrs}/>`;

// Deals variants so that no two of the last few drawn, which stand side by side, are the same. The frame is dealt before
// the west, so a tree at the `seam` between them also avoids the first one dealt, its neighbour.
export function dealer(r: Rand, count: number): (seam?: boolean) => number {
    const recent: number[] = [];
    let first = -1;
    return (seam = false) => {
        const free = range(count, (i) => i).filter((i) => !recent.includes(i) && !(seam && i === first));
        const pick = free[Math.floor(r() * free.length)];
        if (first < 0) first = pick;
        recent.push(pick);
        if (recent.length > count / 2) recent.shift();
        return pick;
    };
}

// Snow along the outer part of a bough that droops from `a` through `b` to its tip: flat where it can rest, with a round lip.
function laden(a: Point, b: Point, tip: Point, from: number, deep: number): string {
    const on = (t: number, dy = 0): Point =>
        [0, 1].map((j) => (1 - t) ** 2 * a[j] + 2 * t * (1 - t) * b[j] + t * t * tip[j] + j * dy) as Point;
    const end = 0.94;
    const mid = (from + end) / 2;
    return `M${at(on(from))}Q${at(on(mid, -deep * 0.4))} ${at(on(end))}Q${at(on(mid + 0.1, deep * 2))} ${at(on(from))}Z`;
}

const moonside = (d: string, snow: number) => `<path d="${d}" fill="url(#snowFace)" opacity="${snow}"/>`;
// Only a pine near enough to show them has shade under its tiers and snow lying on its boughs.
const nearPine = (d: Record<"deep" | "bright" | "load", string>, snow: number) =>
    `<g fill="url(#shadowSoft)" fill-opacity=".5">${d.deep}</g>${moonside(d.bright, snow)}<path d="${d.load}" fill="var(--rime)" fill-opacity=".34"/>`;

// Where tier k of n starts and ends, from the crown (-100) to the ground (0).
function tier(r: Rand, { reach = 74, uneven, deep }: Habit, n: number, k: number): [top: number, bot: number] {
    const set = uneven && k ? (r() - 0.5) * uneven : 0;
    const top = -100 + reach * ((k + set) / n);
    return [top, deep === 1 ? -100 + 90 * ((k + 1) / n) : top + (100 / n) * deep];
}
const bole = (habit: Habit, lean: number): string =>
    habit.bole ? `M${at([lean, -92])}L-3.4 2L3.4 2L${at([lean + 1, -92])}Z` : "M-3 -8L3 -8L3 2L-3 2Z";

// A pine standing on 0,0 in a 100×100 box: tiers of drooping boughs with a broken hem, snow on the moon's side.
function pine(r: Rand, habit: Habit, snow: number, lit: number): string {
    const { hem, droop, lift, ragged } = habit;
    const n = habit.tiers + Math.floor(r() * habit.more);
    const lean = (r() - 0.5) * 8;
    let body = "";
    let bright = "";
    let deep = "";
    let load = "";
    for (let k = 0; k < n; k++) {
        const [top, bot] = tier(r, habit, n, k);
        const dh = bot - top;
        const hw = 50 * SLIM * (habit.crown + ((1 - habit.crown) * (k + 1)) / n) * (1 + (r() - 0.5) * ragged);
        const skew = 1 + (r() - 0.5) * ragged * 1.2;
        const tx = lean * (1 - k / n);
        const [l, right] = [tx - hw * skew, tx + hw * (2 - skew)];
        const tip = () => bot - dh * (lift + r() * 0.06);
        const [yl, yr] = [tip(), tip()];
        const sag = (u: number) => yl + (yr - yl) * u + dh * (droop + lift) * 4 * u * (1 - u);
        let fringe = "";
        for (let i = 0; i < hem; i++) {
            const u0 = i / hem;
            const u1 = (i + 1) / hem;
            const u = u0 + (0.3 + r() * 0.4) / hem;
            const end: Point =
                i === hem - 1
                    ? [right, yr]
                    : [l + (right - l) * (u1 + (r() - 0.5) * 0.05), sag(u1) - dh * (0.05 + r() * 0.09)];
            fringe += `Q${at([l + (right - l) * u, sag((u0 + u1) / 2) + dh * (0.1 + r() * 0.12)])} ${at(end)}`;
        }
        body += `M${at([tx, top])}Q${at([tx + (l - tx) * 0.42, top + dh * 0.6])} ${at([l, yl])}${fringe}Q${at([tx + (right - tx) * 0.42, top + dh * 0.6])} ${at([tx, top])}Z`;
        if (k) deep += `<ellipse cx="${f(tx)}" cy="${f(top + dh * 0.42)}" rx="${f(hw * 0.46)}" ry="${f(dh * 0.19)}"/>`;
        const slope = (x: number, y: number, from: number, thick: number) =>
            laden([tx, top], [tx + (x - tx) * 0.42, top + dh * 0.6], [x, y], from, thick);
        load +=
            lit > 0
                ? slope(l, yl, 0.68, 1.2) + slope(right, yr, 0.5, 2.1)
                : slope(l, yl, 0.5, 2.1) + slope(right, yr, 0.68, 1.2);
        const [far, yf] = lit > 0 ? [right - tx, yr] : [l - tx, yl];
        bright += `M${at([tx, top])}Q${at([tx + far * 0.42, top + dh * 0.58])} ${at([tx + far * 0.92, yf - dh * 0.03])}Q${at([tx + far * 0.66, top + dh * 0.86])} ${at([tx + far * 0.5, top + dh * 0.62])}Q${at([tx + far * 0.36, top + dh * 0.66])} ${at([tx + far * 0.05, top + dh * 0.2])}Z`;
    }
    return `<path d="${body}${bole(habit, lean)}"/>${snow > 0.3 ? nearPine({ deep, bright, load }, snow) : moonside(bright, snow)}`;
}

// A dead pine on 0,0 in the same box: a bole snapped off at the top, a few broken limbs, and light down the moon's side.
function snag(r: Rand, lit: number): string {
    const lean = (r() - 0.5) * 12;
    const half = (y: number) => 1.6 + (1 + y / 100) * 4.6;
    const cx = (y: number) => (-y / 100) * lean;
    let limbs = "";
    let snow = "";
    for (let i = 0; i < 7; i++) {
        const y = -34 - i * 8 - r() * 7;
        const dir = i % 2 ? 1 : -1;
        const len = (34 - i * 2.6) * (0.25 + r() * 0.75);
        const tip: Point = [cx(y) + dir * len, y - 5 + r() * 9];
        const bend: Point = [cx(y) + dir * len * 0.55, y - 1 + r() * 2];
        // Both sides wind the way the bole does, so no limb cuts a hole where it joins.
        const [first, last]: Point[] =
            dir > 0
                ? [
                      [cx(y), y + 1.6],
                      [cx(y), y - 1.6],
                  ]
                : [
                      [cx(y), y - 1.6],
                      [cx(y), y + 1.6],
                  ];
        const [out, back]: Point[] = [first, last].map((q): Point => [bend[0], bend[1] + (q[1] - y) * 0.7]);
        limbs += `M${at(first)}Q${at(out)} ${at(tip)}Q${at(back)} ${at(last)}Z`;
        snow += `M${at([cx(y) + dir * 3, y - 2])}Q${at([bend[0], bend[1] - 1.7])} ${at(tip)}Q${at([bend[0], bend[1] - 0.2])} ${at([cx(y) + dir * 3, y - 0.8])}Z`;
    }
    const top = -100;
    const side = (y: number, k: number): Point => [cx(y) + lit * half(y) * k, y];
    const stem = `M${at([lean - 1.6, top + 7])}L-6.4 2L6.4 2L${at([lean + 1.7, top + 3])}L${at([lean + 0.7, top + 8])}L${at([lean - 0.4, top])}Z`;
    const edge = `M${at(side(top + 8, 0.9))}L${at(side(-4, 0.95))}L${at(side(-4, 0.45))}Z`;
    return `<path d="${stem}${limbs}"/>${moonside(edge, 0.6)}<path d="${snow}" fill="var(--rime)" fill-opacity=".4"/>`;
}

function tuft(r: Rand): string {
    const n = 5 + Math.floor(r() * 4);
    return `<path d="${range(n, (i) => {
        const x = (i - n / 2) * 2.6;
        const len = 12 + r() * 22;
        const lean = (i - n / 2) * 3.2 + (r() - 0.5) * 8;
        return `M${at([x - 1.1, 0])}Q${at([x + lean * 0.2, -len * 0.6])} ${at([x + lean, -len])}Q${at([x + lean * 0.3 + 1.1, -len * 0.5])} ${at([x + 1.1, 0])}Z`;
    }).join("")}"/>`;
}

// Ten units to the stone's radius: a weathered outline, flatter underneath, its snow cap cut from the same top edge.
function stone(r: Rand, lit: number): string {
    const wear = noise(r, 9);
    const rim = (a: number): Point => {
        const k = 1 + wear((a / (Math.PI * 2)) * 9) * 0.13 * ROUGH.ground;
        const y = Math.sin(a) * 8 * k;
        return [Math.cos(a) * 13 * k, y > 0 ? y * 0.72 : y];
    };
    const cap = range(6, (i) => rim(-Math.PI / 2 + lit * (i * 0.32 - 0.5)));
    const heap = [
        ...cap.map(([x, y]): Point => [x * 0.98, y - 1.1]),
        ...[...cap].reverse().map(([x, y]): Point => [x * 0.94, y * 0.8 + 0.5]),
    ];
    const under = [...cap].reverse().map(([x, y], i): Point => [x * 0.9, y * 0.55 + 0.6 * (i % 2)]);
    return (
        `<ellipse cx="${-lit * 4.8}" cy="4.8" rx="16.5" ry="3.6" fill="url(#shadowSoft)"/><ellipse cx="0" cy="4.5" rx="11" ry="2.4" fill="url(#contactAO)"/>` +
        `<path d="${closed(range(13, (i) => rim((i / 13) * Math.PI * 2)))}" fill="url(#rock)"/><path d="${closed([...cap, ...under])}" fill="url(#snowFace)" opacity=".75"/><path class="frost" d="${closed(heap)}" fill="var(--snow)" fill-opacity=".72"/>`
    );
}

// A hundred units to the drift's half-width, its crest worn by the wind.
function drift(r: Rand, lit: number): string {
    const wind = noise(r);
    const crest = lit * 0.18;
    const top = (u: number) =>
        -8.5 * (1 - ((u - crest) / (1 + Math.abs(crest))) ** 2) + wind(u * 4 + 9) * 1.9 * ROUGH.ground;
    const ridge = range(9, (i): Point => [-100 + i * 25, i % 8 ? top(-1 + i / 4) : 2]);
    const foot = range(5, (i): Point => [66 - i * 33, 7 + wind(i * 1.7 + 30) * 1.6 * ROUGH.ground]);
    const lip = range(6, (i): Point => [-42 + i * 21, top(-0.42 + i * 0.21) + 0.6]);
    const shade = [...lip].reverse().map(([x, y], i): Point => [x, y + (i % 5 ? 3.4 : 0.6)]);
    return `<path d="${closed([...ridge, ...foot])}" fill="url(#drift)"/><path class="frost" d="${closed([...lip, ...shade])}" fill="url(#snowFace)" opacity=".26"/>`;
}

export const COUNT = { far: 8, back: 7, mid: 8, spire: 4, fir: 4, snag: 2, tuft: 8, stone: 5, drift: 5 };
export type Kind = keyof typeof COUNT;

/** Every variant of every kind. `wild` draws the kinds that joined the wood later, so the rest keep their shapes. */
export function variants(r: Rand, wild: Rand, lit: number): Record<Kind, string[]> {
    const draw: Record<Kind, () => string> = {
        far: () => pine(r, { ...PINE, hem: 2 }, 0.16, lit),
        back: () => pine(r, { ...PINE, hem: 3 }, 0.24, lit),
        mid: () => pine(r, PINE, 0.42, lit),
        spire: () => pine(wild, SPIRE, 0.42, lit),
        fir: () => pine(wild, FIR, 0.42, lit),
        snag: () => snag(wild, lit),
        tuft: () => tuft(r),
        stone: () => stone(r, lit),
        drift: () => drift(r, lit),
    };
    const kind = (k: Kind) => range(COUNT[k], () => draw[k]());
    return {
        far: kind("far"),
        back: kind("back"),
        mid: kind("mid"),
        spire: kind("spire"),
        fir: kind("fir"),
        snag: kind("snag"),
        tuft: kind("tuft"),
        stone: kind("stone"),
        drift: kind("drift"),
    };
}

export const symbols = (kind: Kind, bodies: string[]): string =>
    bodies.map((body, i) => `<symbol id="${kind}${i}" overflow="visible">${body}</symbol>`).join("");

// Redraws a variant in place, with no transform: Chrome gives each transformed shape that stands apart its own layer.
export function stamp(body: string, x: number, y: number, sx: number, sy: number): string {
    const by: Record<string, (n: number) => number> = {
        cx: (n) => x + n * sx,
        cy: (n) => y + n * sy,
        rx: (n) => n * Math.abs(sx),
        ry: (n) => n * Math.abs(sy),
    };
    return body
        .replace(/ d="[^"]*"/g, (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => at([x + a * sx, y + b * sy])))
        .replace(/ (cx|cy|rx|ry)="([^"]*)"/g, (_, name: string, n) => ` ${name}="${f(by[name](Number(n)))}"`);
}

/** The frame, in whole units, that holds every point and circle a body draws, with `pad` to spare around it. */
export function bounds(body: string, pad: number): [x: number, y: number, width: number, height: number] {
    const points = [...body.matchAll(/ d="([^"]*)"/g)].flatMap(([, d]) =>
        [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]): Point => [Number(x), Number(y)]),
    );
    for (const [shape] of body.matchAll(/<(?:circle|ellipse)[^>]*>/g)) {
        const [cx, cy, r, rx = r, ry = r] = ["cx", "cy", "r", "rx", "ry"].map((name) => {
            const value = shape.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
            return value === undefined ? undefined : Number(value);
        });
        points.push([cx! - rx!, cy! - ry!], [cx! + rx!, cy! + ry!]);
    }
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    const [x, y] = [Math.floor(Math.min(...xs) - pad), Math.floor(Math.min(...ys) - pad)];
    return [x, y, Math.ceil(Math.max(...xs) + pad) - x, Math.ceil(Math.max(...ys) + pad) - y];
}

interface Limb {
    from: Point;
    angle: number;
    len: number;
    w: number;
}

const bend = ({ from, angle, len }: Limb) => {
    const dir = Math.cos(angle) < 0 ? -1 : 1;
    const bent = angle - dir * BOUGH_LIFT;
    const elbow: Point = [from[0] + Math.cos(angle) * len * 0.5, from[1] + Math.sin(angle) * len * 0.5];
    const tip: Point = [elbow[0] + Math.cos(bent) * len * 0.5, elbow[1] + Math.sin(bent) * len * 0.5];
    return { dir, bent, elbow, tip };
};

/** Snow lying from `start` along a bough's upper side, short of the leaves that shelter its end. */
export function settled(limb: Limb, start: number): string {
    const { from, w } = limb;
    const { elbow, tip } = bend(limb);
    const on = (t: number, up: number): Point => [
        (1 - t) ** 2 * from[0] + 2 * t * (1 - t) * elbow[0] + t * t * tip[0],
        (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * elbow[1] + t * t * tip[1] - w * (1 - t * 0.62) * up,
    ];
    const along = (u: number) => start + (0.88 - start) * u;
    const top = [0, 0.2, 0.4, 0.6, 0.8, 1].map((u, i) => on(along(u), i % 5 ? 1.12 + (i % 2) * 0.14 : 0.94));
    const lip = [0.88, 0.72, 0.55, 0.36, 0.17].map((u, i) => on(along(u), 0.62 + (i % 2) * 0.24));
    return `M${open([...top, ...lip, top[0]])}Z`;
}

// Grows a bough: every limb bends gently upward, tapers to a round tip, and bears shorter, thinner limbs on alternate sides.
export function grow(limb: Limb, r: Rand, level = 1): { d: string; tips: Point[] } {
    const { from, angle, len, w } = limb;
    const { dir, bent, elbow, tip } = bend(limb);
    const off = (p: Point, a: number, k: number): Point => [p[0] - Math.sin(a) * k, p[1] + Math.cos(a) * k];
    const end = Math.max(0.9, w * 0.32);
    let d = `M${at(off(from, angle, -w))}Q${at(off(elbow, angle, -w * 0.62))} ${at(off(tip, bent, -end))}Q${at([tip[0] + Math.cos(bent) * end * 2.4, tip[1] + Math.sin(bent) * end * 2.4])} ${at(off(tip, bent, end))}Q${at(off(elbow, angle, w * 0.62))} ${at(off(from, angle, w))}Z`;
    const tips = [tip];
    if (level >= BOUGH.levels) return { d, tips };
    for (const [i, t] of [0.42, 0.62, 0.82].entries()) {
        const u = 1 - t;
        const on = (j: 0 | 1) => u * u * from[j] + 2 * u * t * elbow[j] + t * t * tip[j];
        const side = i % 2 ? 1 : -1;
        const child = grow(
            {
                from: [on(0), on(1)],
                angle: angle + dir * (side > 0 ? BOUGH.spread * 0.45 : -BOUGH.spread) * (0.8 + r() * 0.4),
                len: len * (0.56 - i * 0.08) * (0.85 + r() * 0.3),
                w: w * (1 - t * 0.6) * 0.55,
            },
            r,
            level + 1,
        );
        d += child.d;
        tips.push(...child.tips);
    }
    return { d, tips };
}

type Clump = [x: number, y: number, rx: number, ry: number];
const inside = ([x, y, rx, ry]: Clump, [px, py]: Point, k = 1) =>
    ((px - x) / (rx * k)) ** 2 + ((py - y) / (ry * k)) ** 2 < 1;

// One clump's edge as overlapping leaves: each is a scallop swept to one side, its tip drawn out by `point`. Now and then
// the sky cuts in between two leaves; it always opens to the edge, because a hole inside a crown reads as an eye.
function leafy([x, y, rx, ry]: Clump, r: Rand, tooth = LEAF.tooth): string {
    const n = Math.max(6, Math.round((Math.PI * (rx + ry)) / tooth));
    const wave = noise(r, 5);
    const on = (a: number, k: number): Point => [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
    const body = (a: number) => 0.92 + wave((a / (Math.PI * 2)) * 5) * 0.12;
    const step = (Math.PI * 2) / n;
    let d = `M${at(on(0, body(0)))}`;
    for (let i = 0; i < n; i++) {
        const a = i * step;
        const out = body(a) + (tooth / (rx + ry)) * (0.7 + r() * 0.8) * (1 + LEAF.point);
        d += `Q${at(on(a + step * (0.5 + LEAF.point * (r() - 0.2)), out))} ${at(on(a + step, body(a + step) * (i % 5 === 2 ? 0.74 : 1)))}`;
    }
    return `${d}Z`;
}

interface Foliage {
    id: string;
    at: Point;
    r: number;
    tips?: Point[];
}

// Leaves gather at the twigs' tips, or fan out in shelves where a canopy bough has none to show.
function gather({ at: [cx, cy], r: R, tips }: Foliage, r: Rand): Clump[] {
    const seats: Point[] =
        tips ??
        range(11, (i) => {
            const a = i * 2.4 + r() * 0.5;
            const d = R * Math.sqrt((i + 0.4) / 11) * 0.86;
            return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.62];
        });
    return seats.map(([x, y], i) => {
        const near = 1 - 0.45 * Math.min(1, Math.hypot(x - cx, y - cy) / R);
        const rx = R * 0.36 * LEAF.size * near * (i % 3 ? 0.78 : 1.1) * (0.85 + r() * 0.3);
        return [x, y - rx * 0.12, rx, rx * LEAF.flat * (0.9 + r() * 0.2)];
    });
}

export function foliage(leaves: Foliage, r: Rand, lit: number): string {
    const clumps = gather(leaves, r);
    const { id, r: R } = leaves;
    const body = clumps.map((c) => leafy(c, r)).join("");
    const core = clumps
        .map(([x, y, rx, ry]): Clump => [x - lit * rx * 0.2, y + ry * 0.3, rx * 0.62, ry * 0.5])
        .map((c) => leafy(c, r, LEAF.tooth * 1.5))
        .join("");
    // Snow settles only on tops open to the sky, thickest toward the moon.
    const frost = clumps
        .filter((c) => !clumps.some((q) => q !== c && inside(q, [c[0] + lit * c[2] * 0.15, c[1] - c[3] * 0.9])))
        .map(([x, y, rx, ry]) => {
            const p = (u: number, k: number): Point => [x + lit * u * rx, y - ry * k];
            return `M${at(p(-0.5, 0.78))}Q${at(p(0.1, 1.34))} ${at(p(0.74, 0.62))}Q${at(p(0.5, 0.7))} ${at(p(0.36, 0.76))}Q${at(p(0.22, 0.72))} ${at(p(0.08, 0.88))}Q${at(p(-0.2, 0.8))} ${at(p(-0.5, 0.78))}Z`;
        })
        .join("");
    return (
        `<use href="#${id}" transform="translate(${f(lit * R * 0.024)} ${f(-R * 0.022)})" fill="url(#rim${lit < 0 ? "L" : ""})"/><g fill="var(--leaf)"><path id="${id}" d="${body}"/></g>` +
        `<path d="${core}" fill="url(#core)" opacity=".72"/><path class="frost" d="${frost}" fill="var(--rime)" opacity=".62"/>`
    );
}
