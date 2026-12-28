// Build-time geometry for the wood: seeded noise, soft outlines, and the few variants every pine, tuft, stone and drift reuses.

type Rand = () => number;
export type Point = [x: number, y: number];

const PINE = { slim: 0.86, hem: 6, droop: 0.06, lift: 0.24 };
const BOUGH = { spread: 0.72, levels: 3 };
export const BOUGH_LIFT = 0.42;
const LEAF = { size: 0.82, flat: 0.62, tooth: 8.5, point: 0.7, holes: 5 };
// How far wind and wear push an outline: broad on the ridge, fine on bark and stone.
export const ROUGH = { ridge: 20, bark: 2.8, ground: 1.2 };

const f = (n: number): number => Math.round(n * 10) / 10;
const at = ([x, y]: Point): string => `${f(x)} ${f(y)}`;
const range = <T>(n: number, fn: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => fn(i));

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

// A pine standing on 0,0 in a 100×100 box: tiers of drooping boughs with a broken hem, snow on the moon's side.
function pine(r: Rand, hem: number, snow: number, lit: number): string {
    const n = 4 + Math.floor(r() * 2);
    const lean = (r() - 0.5) * 8;
    let body = "";
    let bright = "";
    let dim = "";
    for (let k = 0; k < n; k++) {
        const top = -100 + 74 * (k / n);
        const bot = -100 + 90 * ((k + 1) / n);
        const dh = bot - top;
        const hw = 50 * PINE.slim * (0.36 + (0.64 * (k + 1)) / n) * (0.9 + r() * 0.2);
        const skew = 0.88 + r() * 0.24;
        const tx = lean * (1 - k / n);
        const [l, right] = [tx - hw * skew, tx + hw * (2 - skew)];
        const tip = () => bot - dh * (PINE.lift + r() * 0.06);
        const [yl, yr] = [tip(), tip()];
        const sag = (u: number) => yl + (yr - yl) * u + dh * (PINE.droop + PINE.lift) * 4 * u * (1 - u);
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
        const [far, yf, dark] = lit > 0 ? [right - tx, yr, l - tx] : [l - tx, yl, right - tx];
        bright += `M${at([tx, top])}Q${at([tx + far * 0.42, top + dh * 0.58])} ${at([tx + far * 0.92, yf - dh * 0.03])}Q${at([tx + far * 0.66, top + dh * 0.86])} ${at([tx + far * 0.5, top + dh * 0.62])}Q${at([tx + far * 0.36, top + dh * 0.66])} ${at([tx + far * 0.05, top + dh * 0.2])}Z`;
        dim += `M${at([tx, top])}Q${at([tx + dark * 0.28, top + dh * 0.4])} ${at([tx + dark * 0.52, top + dh * 0.62])}Q${at([tx + dark * 0.18, top + dh * 0.44])} ${at([tx, top + dh * 0.24])}Z`;
    }
    return (
        `<path d="${body}M-3 -8L3 -8L3 2L-3 2Z"/><path d="${bright}" fill="url(#snowFace)" opacity="${snow}"/>` +
        (snow > 0.3 ? `<path d="${dim}" fill="url(#snowFace)" opacity="${f(snow * 0.3)}"/>` : "")
    );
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
    const under = [...cap].reverse().map(([x, y], i): Point => [x * 0.9, y * 0.55 + 0.6 * (i % 2)]);
    return (
        `<ellipse cx="${-lit * 4.8}" cy="4.8" rx="16.5" ry="3.6" fill="url(#shadowSoft)"/><ellipse cx="0" cy="4.5" rx="11" ry="2.4" fill="url(#contactAO)"/>` +
        `<path d="${closed(range(13, (i) => rim((i / 13) * Math.PI * 2)))}" fill="url(#rock)"/><path d="${closed([...cap, ...under])}" fill="url(#snowFace)" opacity=".75"/>`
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
    return `<path d="${closed([...ridge, ...foot])}" fill="url(#drift)"/><path class="frost" d="${closed([...lip, ...shade])}" fill="url(#snowFace)" opacity=".15"/>`;
}

export const COUNT = { far: 8, back: 7, mid: 8, tuft: 8, stone: 5, drift: 5 };
export type Kind = keyof typeof COUNT;

export function variants(r: Rand, lit: number): Record<Kind, string[]> {
    const draw: Record<Kind, () => string> = {
        far: () => pine(r, 2, 0.16, lit),
        back: () => pine(r, 3, 0.24, lit),
        mid: () => pine(r, PINE.hem, 0.42, lit),
        tuft: () => tuft(r),
        stone: () => stone(r, lit),
        drift: () => drift(r, lit),
    };
    const kind = (k: Kind) => range(COUNT[k], () => draw[k]());
    return {
        far: kind("far"),
        back: kind("back"),
        mid: kind("mid"),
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

export interface Limb {
    from: Point;
    angle: number;
    len: number;
    w: number;
}

// Grows a bough: every limb bends gently upward, tapers to a round tip, and bears shorter, thinner limbs on alternate sides.
export function grow(limb: Limb, r: Rand, level = 1): { d: string; tips: Point[] } {
    const { from, angle, len, w } = limb;
    const dir = Math.cos(angle) < 0 ? -1 : 1;
    const bent = angle - dir * BOUGH_LIFT;
    const elbow: Point = [from[0] + Math.cos(angle) * len * 0.5, from[1] + Math.sin(angle) * len * 0.5];
    const tip: Point = [elbow[0] + Math.cos(bent) * len * 0.5, elbow[1] + Math.sin(bent) * len * 0.5];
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

// One clump's edge as overlapping leaves: each is a scallop swept to one side, its tip drawn out by `point`.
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
        d += `Q${at(on(a + step * (0.5 + LEAF.point * (r() - 0.2)), out))} ${at(on(a + step, body(a + step)))}`;
    }
    return `${d}Z`;
}

// Sky gaps are cut by winding: a hole wound the other way, once for each clump over it, brings the fill back to zero.
function gap([x, y]: Point, size: number, times: number, r: Rand): string {
    const pts = range(6, (i): Point => {
        const a = -(i / 6) * Math.PI * 2;
        const k = size * (0.6 + r() * 0.7);
        return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.72];
    });
    return closed(pts).repeat(times);
}

export interface Foliage {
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
    let body = clumps.map((c) => leafy(c, r)).join("");
    const holes: Point[] = [];
    for (let i = 0; i < 60 && holes.length < LEAF.holes; i++) {
        const [x, y, rx, ry] = clumps[Math.floor(r() * clumps.length)];
        const a = r() * Math.PI * 2;
        const p: Point = [x + Math.cos(a) * rx * 0.62, y + Math.sin(a) * ry * 0.62];
        const over = clumps.filter((c) => inside(c, p, 1.05)).length;
        const whole = clumps.filter((c) => inside(c, p, 0.8)).length;
        if (over !== whole || over > 2 || holes.some((h) => Math.hypot(h[0] - p[0], h[1] - p[1]) < R * 0.3)) continue;
        holes.push(p);
        body += gap(p, R * 0.075, over, r);
    }
    const open = (c: Clump) => !holes.some((h) => inside(c, h, 1.3));
    const core = clumps
        .map(([x, y, rx, ry]): Clump => [x - lit * rx * 0.2, y + ry * 0.3, rx * 0.62, ry * 0.5])
        .filter(open)
        .map((c) => leafy(c, r, LEAF.tooth * 1.5))
        .join("");
    // Snow settles only on tops open to the sky, thickest toward the moon.
    const frost = clumps
        .filter((c) => !clumps.some((q) => q !== c && inside(q, [c[0] + lit * c[2] * 0.15, c[1] - c[3] * 0.9])))
        .map(([x, y, rx, ry]) => {
            const p = (u: number, k: number): Point => [x + lit * u * rx, y - ry * k];
            return `M${at(p(-0.5, 0.78))}Q${at(p(0.1, 1.24))} ${at(p(0.74, 0.62))}Q${at(p(0.5, 0.7))} ${at(p(0.36, 0.76))}Q${at(p(0.22, 0.72))} ${at(p(0.08, 0.88))}Q${at(p(-0.2, 0.8))} ${at(p(-0.5, 0.78))}Z`;
        })
        .join("");
    return (
        `<use href="#${id}" transform="translate(${f(lit * R * 0.035)} ${f(-R * 0.03)})" fill="var(--leaf-lit)" opacity=".46"/><path id="${id}" d="${body}" fill="var(--leaf)"/>` +
        `<path d="${core}" style="fill:color-mix(in oklab, var(--leaf), var(--near) 55%)" opacity=".72"/><path class="frost" d="${frost}" fill="var(--snow)" opacity=".48"/>`
    );
}
