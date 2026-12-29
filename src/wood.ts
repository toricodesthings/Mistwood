// The wood: eight depth layers painted in inline SVG, so the site ships it with no image request.
import {
    COUNT,
    BOUGH_LIFT,
    ROUGH,
    closed,
    cubic,
    dealer,
    f,
    foliage,
    grow,
    lane,
    noise,
    open,
    rng,
    settled,
    spend,
    stamp,
    symbols,
    use,
    variants,
    type Kind,
    type Path,
    type Point,
} from "./shapes";
import { LAMPLIT, lampLit, pools, warmed, type Light, type Piece } from "./lamplight";
import { backed, bark, clods, glints, grain, forestFloor, groundDefs, relief, type Spine, weathered } from "./surfaces";
import { meadow, RANKS, STAND, swell } from "./treeline";
import { ELDERS, undergrowth } from "./undergrowth";

const W = 1600;
const H = 1000;
const HORIZON = 600;
// The world runs on past the frame's left edge, off screen until the walk home turns toward it.
const WEST = 1200;

export interface Branch {
    y: number;
    len: number;
    rise?: number;
    w?: number;
}
export interface Trunk {
    x: number;
    w: number;
    lean?: number;
    side?: "l" | "r";
    branches?: Branch[];
}
export interface Composition {
    seed?: number;
    optics?: boolean;
    moon?: { x: number; y: number };
    cottage?: { x: number; s?: number };
    path?: Path;
    pond?: { x: number; y: number; rx: number };
    saplings?: [number, number, number][];
    beams?: number[];
    motes?: number;
    trunks?: Trunk[];
    canopy?: [number, number, number][];
    /** The trees, moss, flowers and lamps of src/undergrowth.ts, laid out for this composition's own path and pond. */
    undergrowth?: boolean;
}

export const COMPOSITION: Composition = {
    seed: 11,
    optics: true,
    moon: { x: 1180, y: 150 },
    cottage: { x: 320, s: 2 },
    path: { from: 0.42, to: 0.225 },
    pond: { x: 1300, y: 815, rx: 250 },
    saplings: [
        [1150, 772, 120],
        [1455, 764, 175],
        [1330, 722, 80],
    ],
    beams: [0.62],
    motes: 10,
    undergrowth: true,
    trunks: [
        {
            x: 110,
            w: 110,
            lean: 0.1,
            side: "l",
            branches: [
                { y: 0.26, len: 230 },
                { y: 0.52, len: 130 },
            ],
        },
        {
            x: 1500,
            w: 120,
            lean: -0.12,
            side: "r",
            branches: [
                { y: 0.3, len: 150 },
                { y: 0.52, len: 110 },
            ],
        },
    ],
    canopy: [
        [60, 10, 190],
        [300, -40, 150],
        [1450, -30, 150],
        [1590, 30, 160],
    ],
};

// Stops of one colour along a curve, close enough together that no band shows.
const fade = (colour: string, at: (t: number) => number, n = 9): string =>
    Array.from({ length: n + 1 }, (_, i) => {
        const t = (i / n) ** 1.4;
        return `<stop offset="${f(t * 100) / 100}" stop-color="var(--${colour})" stop-opacity="${f(at(t) * 100) / 100}"/>`;
    }).join("");

// Transforms only reach the compositor on HTML elements, so every layer and every swaying piece is a div around an SVG.
const pane = (cls: string, d: number, body: string, defs = "", kids = ""): string =>
    `<div class="layer ${cls}" style="--d:${d}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><defs>${defs}</defs>${body}</svg>${kids}</div>`;

const sway = (ox: number, oy: number, cls: string, style: string, body: string): string =>
    `<div class="sway ${cls}" style="--ox:${f(ox)};--oy:${f(oy)};${style}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${body}</svg></div>`;

const scan = (from: number, to: number, step: () => number, fn: (x: number) => string): string => {
    let out = "";
    for (let x = from; x < to; x += step()) out += fn(x);
    return out;
};

const PINE_TIERS = 4;
const SEAM = 200;
const OZONE = "#3f6fa6";
// The light shaft as the canopy cuts it: each strand's offset, half-width and strength.
const STRANDS: [number, number, number][] = [
    [-178, 12, 0.6],
    [-126, 26, 1],
    [-62, 9, 0.55],
    [0, 44, 1],
    [72, 13, 0.7],
    [128, 30, 0.9],
    [186, 8, 0.45],
];
const BOUGH_DRAWS = 203;

// One outline for the frame and the west, so they never overlap; the frame's points draw first and keep their seed.
function ridge(
    rand: () => number,
    rw: () => number,
    y: number,
    amp: number,
    step: number,
    broad: number,
    rn: () => number,
) {
    const hills = noise(rn);
    const crags = noise(rn);
    const at = (r: () => number, x: number): Point => [
        x,
        y - r() * amp - Math.sin(x / 310) * amp * 0.6 + hills(x / 230 + 9) * broad + crags(x / 61 + 30) * broad * 0.3,
    ];
    const run = (r: () => number, from: number, to: number) =>
        Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => at(r, from + i * step));
    const frame = run(rand, 0, W + step + 1);
    return `M${-WEST} ${H}L${open([...run(rw, -WEST, 0), ...frame])}L${W} ${H}Z`;
}

// Prime-ratio durations prevent sibling boughs from locking into a metronomic phase.
const SWAY_PRIMES = [11.3, 13.7, 17.3, 19.1, 23.3, 15.7, 21.1, 12.7];
function leafSway([ox, oy]: Point, idx: number, rand: () => number, leaves: string): string {
    const delay = f(rand() * 11);
    spend(rand, BOUGH_DRAWS);
    return sway(ox, oy, "leaf", `--sway:${SWAY_PRIMES[idx % SWAY_PRIMES.length]}s;--delay:-${delay}s`, leaves);
}

function trunk(
    { x, w, lean = 0, side = "l", branches = [] }: Trunk,
    rand: () => number,
    i: number,
    lit: number,
    o: boolean,
    rs: () => number,
    { hung = [], lights = [], wear: rb }: { hung?: string[]; lights?: Light[]; wear: () => number },
): { body: string; leaves: string } {
    const pts = 22;
    const fine = 3;
    const wear = [noise(rs), noise(rs)];
    const jitter = Array.from({ length: pts + 1 }, () => (rand() - 0.5) * 2.5);
    const L: string[] = [];
    const R: string[] = [];
    const knot = (y: number) =>
        branches.reduce((sum, b) => sum + w * 0.06 * Math.exp(-(((y - H * b.y - 14) / 34) ** 2)), 0);
    const spine: Spine = (y) => {
        const t = (H + 40 - y) / (H + 120);
        const flare = t < 0.12 ? (1 - t / 0.12) ** 2 * w * 0.9 : 0;
        return [x + lean * t * t * 160 + Math.sin(t * 5 + i) * 6, (w / 2) * (1 - 0.32 * t) + flare];
    };
    for (let k = 0; k <= pts * fine; k++) {
        const y = H + 40 - (k / (pts * fine)) * (H + 120);
        const [cx, half] = spine(y);
        const hw = half + jitter[Math.floor(k / fine)];
        const worn = (n: number) => (wear[n](k * 0.43 + 3) + wear[n](k * 0.13 + 30) * 1.6) * ROUGH.bark;
        const [kl, kr] = side === "l" ? [0, knot(y)] : [knot(y), 0];
        L.push(`${f(cx - hw - kl + worn(0))},${f(y)}`);
        R.unshift(`${f(cx + hw + kr + worn(1))},${f(y)}`);
    }
    const grad = (o ? "cyl" : "bark") + (side === "l" ? "L" : "R");
    let out = `<polygon fill="url(#${grad})" points="${L.join(" ")} ${R.join(" ")}"/>`;
    spend(rand, 6);
    let leaves = "";
    const warm: string[] = [];
    for (const [bi, b] of branches.entries()) {
        const by = H * b.y;
        const bx = x + lean * (1 - b.y) ** 2 * 160;
        const dir = side === "l" ? 1 : -1;
        const ex = bx + dir * b.len;
        const ey = by - b.len * (b.rise ?? 0.35);
        const bw = b.w ?? w * 0.12;
        const bough = {
            from: [bx, by] as Point,
            angle: Math.atan2(ey - by, ex - bx),
            len: Math.hypot(ex - bx, ey - by),
            w: bw,
        };
        const limb = { ...bough, angle: bough.angle + dir * BOUGH_LIFT * 0.5 };
        const { d, tips } = grow(limb, rs);
        out += `<path d="${d}" fill="var(--bark)"/><path class="frost" d="${settled(limb, (w * 0.46) / b.len + 0.06)}" fill="url(#snowFace)" fill-opacity=".8"/>`;
        const light = lights[bi] ? `url(#${lights[bi].id})` : "";
        warm[bi] = d;
        const id = `leaf${side}${bi}`;
        const crown = foliage({ id, at: [ex, ey], r: b.len * 0.55, tips }, rs, lit);
        leaves += leafSway(
            [ex, ey + 40],
            i * 2 + bi,
            rand,
            (hung[bi] ?? "") + crown + (light && `<use href="#${id}" fill="${light}" fill-opacity=".34"/>`),
        );
    }
    // Bark runs over the boughs' roots, so they grow out of the trunk instead of ending on it.
    out += bark(rb, spine, side === "l" ? 1 : -1);
    // Each lantern warms the bough it hangs from; the lower hangs close enough to warm the bark that faces it as well.
    // One outline for both, so their light never doubles where the bough joins.
    for (const [i, { id, y, reach }] of lights.entries()) {
        const edge = (side === "l" ? R : L).filter((p) => i && Math.abs(Number(p.split(",")[1]) - y) < reach);
        const facing = edge.map((p) => p.replace(",", " "));
        const [from, to] = [edge[0], edge[edge.length - 1]].map((p) => p?.split(",")[1]);
        const bank = i ? `M${facing.join("L")}L${x} ${to}L${x} ${from}Z` : "";
        out += `<path d="${warm[i]}${bank}" fill="url(#${id})" fill-opacity=".6"/>`;
    }
    out = `<ellipse cx="${f(x - lit * 56)}" cy="${H - 6}" rx="${f(w * 2.1)}" ry="24" fill="url(#shadowSoft)"/>${out}`;
    if (o) out += `<ellipse cx="${f(x)}" cy="${H - 3}" rx="${f(w * 1.15)}" ry="16" fill="url(#contactAO)"/>`;
    return { body: out, leaves };
}

// The middle of the chimney's mouth, in the cottage's own units, where its smoke starts.
const FLUE: Point = [15.4, -55.4];
// A thread of smoke hanging over the chimney, still, so the drifting puffs always have something to rise along. Each pass is
// narrower than the last, which leaves its edges soft.
function wisp(P: (px: number, py: number) => string): string {
    const [x, y] = FLUE;
    const thread = (k: number) =>
        `M${P(x - 1.3 * k, y)}C${P(x - 4.5 * k, y - 12)} ${P(x + 6 - 4 * k, y - 20)} ${P(x + 4 - 5 * k, y - 32)}Q${P(x + 3 - 6 * k, y - 42)} ${P(x + 10, y - 54)}Q${P(x + 7 + 6 * k, y - 42)} ${P(x + 5 + 5 * k, y - 32)}C${P(x + 7 + 4 * k, y - 20)} ${P(x + 3.5 * k, y - 12)} ${P(x + 1.3 * k, y)}Z`;
    return `<linearGradient id="wisp" x2="0" y1="1" y2="0"><stop offset="0" stop-color="var(--fog)" stop-opacity=".2"/><stop offset=".45" stop-color="var(--fog)" stop-opacity=".11"/><stop offset="1" stop-color="var(--fog)" stop-opacity="0"/></linearGradient><g fill="url(#wisp)">${[1, 0.72, 0.42].map((k) => `<path d="${thread(k)}"/>`).join("")}</g>`;
}

// A stone stack that stands on the roof's near slope: the face toward the gable lies in shade, the one along the ridge in
// moonlight, and each foot follows the slope it rises from.
function chimney(P: (px: number, py: number) => string, s: number): string {
    // Three corners of its foot, each a step across (u) and down (v) the roof.
    const roof = (u: number, v: number): Point => [-12 + u * 33 + v * 16, -39 - u * 5 + v * 18];
    const [back, near, far] = [roof(0.62, 0.15), roof(0.62, 0.36), roof(0.77, 0.36)];
    const top = -53;
    const rise = far[1] - near[1];
    const poly = (p: Point[]) => `M${p.map(([px, py]) => P(px, py)).join("L")}Z`;
    // The stack's two faces, then the wider slab that caps it.
    const shade =
        poly([back, near, [near[0], top], [back[0], top]]) +
        poly([
            [back[0] - 0.8, top + 0.6],
            [near[0], top + 0.8],
            [near[0], top - 1],
            [back[0] - 0.8, top - 1.2],
        ]);
    const light =
        poly([near, far, [far[0], top + rise], [near[0], top]]) +
        poly([
            [near[0], top + 0.8],
            [far[0] + 0.8, top + 0.6 + rise],
            [far[0] + 0.8, top - 1.2 + rise],
            [near[0], top - 1],
        ]);
    const cast = poly([back, near, [near[0] - 7.5, near[1] + 0.6], [back[0] - 7, back[1] + 0.9]]);
    const courses = [-39.4, -42.4, -45.4, -48.4]
        .map((y, i) => {
            const joint = near[0] + (i % 2 ? 1.5 : 3.2);
            return `M${P(i ? back[0] : near[0] - 1.6, y)}L${P(near[0], y)}L${P(far[0], y + rise)}M${P(joint, y - 0.2)}L${P(joint, y - 3.2)}`;
        })
        .join("");
    const [l, m, r] = [back[0] - 1, near[0], far[0] + 1];
    const mouth = P(...FLUE).split(" ");
    return `<path d="${shade}" style="fill:color-mix(in oklab, var(--far), var(--near) 52%)"/>
        <path d="${light}" style="fill:color-mix(in oklab, var(--far), var(--bark-rim) 14%)"/>
        <path d="${courses}" fill="none" stroke="var(--shadow-scene)" stroke-opacity=".34" stroke-width="${f(0.45 * s)}"/>
        <path d="M${P(l, top - 1.2)}Q${P(l + 0.4, top - 3)} ${P(l + 2.6, top - 3)}L${P(r - 1.6, top - 3.6 + rise)}Q${P(r + 0.2, top - 3 + rise)} ${P(r, top - 1.4 + rise)}Q${P((m + r) / 2, top - 0.3 + rise / 2)} ${P(m, top - 0.7)}Q${P((l + m) / 2, top - 0.2)} ${P(l, top - 1.2)}Z" fill="var(--snow)"/>
        <ellipse cx="${mouth[0]}" cy="${mouth[1]}" rx="${f(2 * s)}" ry="${f(0.55 * s)}" fill="var(--near)"/>
        <path d="M${P(back[0] - 0.6, back[1] - 0.6)}Q${P(near[0] - 2.4, near[1] - 2.2)} ${P(near[0], near[1] - 1.3)}Q${P(near[0] + 2, near[1] - 1.9)} ${P(far[0] + 0.8, far[1] - 0.7)}Q${P(far[0], far[1] + 1.1)} ${P(near[0], near[1] + 1)}Q${P(near[0] - 2.4, near[1] - 0.6)} ${P(back[0] - 0.6, back[1] - 0.6)}Z" fill="var(--snow)"/><path d="${cast}" fill="var(--shadow-scene)" fill-opacity=".17"/>`;
}

function cottage({ x, s = 1 }: { x: number; s?: number }, o: boolean, lit: number, rt: () => number): string {
    const y = HORIZON + 46;
    const P = (px: number, py: number) => `${f(x + px * s)} ${f(y + py * s)}`;
    const side = (u: number, v: number) => P(2 + u * 32, -v - u * 5);
    const quad = (u0: number, u1: number, v0: number, v1: number) =>
        `M${side(u0, v0)}L${side(u1, v0)}L${side(u1, v1)}L${side(u0, v1)}Z`;
    let logs = "";
    let logHi = "";
    let ends = "";
    let endDots = "";
    let frontLogs = "";
    for (let v = 4; v < 22; v += 3.6) {
        logs += `M${side(0, v)}L${side(1, v)}`;
        logHi += `M${side(0.03, v + 0.55)}L${side(0.97, v + 0.55)}`;
        ends += `<circle cx="${f(x + 2 * s)}" cy="${f(y - v * s)}" r="${f(1.25 * s)}"/>`;
        endDots += `<circle cx="${f(x + 2 * s)}" cy="${f(y - v * s)}" r="${f(0.45 * s)}"/>`;
        frontLogs += `M${P(-24, -v)}H${f(x + 2 * s)}`;
    }
    const fringe = `M${P(4, -21)}L${P(37, -26)}L${P(37, -24)}Q${P(30, -20.8)} ${P(28, -23.4)}Q${P(22, -19.8)} ${P(18, -21.8)}Q${P(11, -17.8)} ${P(8, -20.4)}Q${P(5, -18.4)} ${P(4, -19)}Z`;
    const roof = `
        <path d="M${P(-25, 0.5)}H${f(x + 2 * s)}L${P(34, -4.5)}L${P(34, -2)}L${P(2, 3)}H${f(x - 25 * s)}Z" fill="var(--far)"/>
        <path d="M${P(-18, 0.8)}v${f(1.8 * s)}M${P(-9, 0.8)}v${f(1.8 * s)}M${P(12, -0.8)}v${f(1.8 * s)}M${P(23, -2.5)}v${f(1.8 * s)}" stroke="var(--shadow-scene)" stroke-opacity=".35" stroke-width="${f(0.55 * s)}"/>
        <path d="M${P(-26.8, -19.2)}L${P(-11, -39.2)}L${P(4.2, -19.8)}" stroke="var(--bark)" stroke-width="${f(1.6 * s)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M${P(-12, -39)}L${P(21, -44)}L${P(37, -26)}L${P(4, -21)}Z" fill="url(#snowRoof)"/>
        <path d="${fringe}" fill="var(--snow)" opacity=".96"/>
        <path d="M${P(-12, -39)}L${P(21, -44)}" stroke="var(--snow)" stroke-width="${f(1.8 * s)}" stroke-linecap="round"/>
        <path d="M${P(-27, -20)}L${P(-11, -40.5)}L${P(4.5, -20.5)}" stroke="var(--snow)" stroke-width="${f(2.4 * s)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M${P(-11, -39.8)}L${P(21, -44.8)}M${P(21.2, -44)}L${P(36.9, -26.2)}" stroke="var(--rim)" stroke-width="${f(0.6 * s)}" stroke-linejoin="round" fill="none"/>`;
    if (!o) {
        const sideWin = (u0: number, u1: number) =>
            `<path class="window" d="${quad(u0, u1, 7, 15)}" fill="var(--hearth)"/><path d="M${side((u0 + u1) / 2, 7)}L${side((u0 + u1) / 2, 15)}M${side(u0, 11)}L${side(u1, 11)}" stroke="var(--bark)" stroke-width="${f(0.9 * s)}"/>`;
        return `<g class="cottage">
        <circle class="hearth-glow" cx="${f(x - 6 * s)}" cy="${f(y - 10 * s)}" r="${f(110 * s)}" fill="url(#hearthGlow)"/>
        <ellipse cx="${f(x - lit * 8 * s)}" cy="${f(y + 1.5 * s)}" rx="${f(48 * s)}" ry="${f(5 * s)}" fill="url(#shadowSoft)"/>
        <path d="M${P(2, 0)}L${P(34, -5)}L${P(34, -27)}L${P(2, -22)}Z" style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 22%)"/>
        <path d="${logs}" stroke="var(--shadow-scene)" stroke-opacity=".34" stroke-width="${f(0.7 * s)}"/>
        <path d="M${P(-24, 0)}H${f(x + 2 * s)}V${f(y - 22 * s)}L${P(-11, -39)}L${P(-24, -22)}Z" fill="var(--bark)"/>
        <path d="${frontLogs}" stroke="var(--shadow-scene)" stroke-opacity=".38" stroke-width="${f(0.7 * s)}"/>
        <path d="M${P(2, 0)}V${f(y - 22 * s)}" stroke="var(--bark-rim)" stroke-width="${f(0.8 * s)}" opacity=".35"/>${roof}${chimney(P, s)}${wisp(P)}
        <circle class="window" cx="${f(x - 11 * s)}" cy="${f(y - 29 * s)}" r="${f(2.6 * s)}" fill="var(--hearth)"/>
        <path class="window" d="M${P(-16, 0)}v${f(-12 * s)}a${f(5 * s)} ${f(5 * s)} 0 0 1 ${f(10 * s)} 0v${f(12 * s)}Z" fill="var(--hearth)" opacity=".92"/>
        <rect class="window" x="${f(x - 3 * s)}" y="${f(y - 15 * s)}" width="${f(3.5 * s)}" height="${f(7 * s)}" rx="${f(0.6 * s)}" fill="var(--hearth)" opacity=".85"/>
        ${sideWin(0.18, 0.42)}${sideWin(0.6, 0.84)}
        <path d="M${P(-30, 4)}v${f(-17 * s)}" stroke="var(--bark)" stroke-width="${f(1.4 * s)}"/>
        <circle class="lantern" cx="${f(x - 30 * s)}" cy="${f(y - 13.5 * s)}" r="${f(2.4 * s)}" fill="var(--hearth)"/>
    </g>`;
    }
    const sideGrain = grain(rt, (u, v) => [x + (2 + u * 32) * s, y - (v + u * 5) * s], 16, 0.4 * s, 0.2);
    const frontGrain = grain(rt, (u, v) => [x + (u * 26 - 24) * s, y - v * s], 14, 0.4 * s, 0.1);
    // The roof's slope, from its ridge (v 0) to its eave (1).
    const slope = Array.from({ length: 8 }, (): Point => {
        const [u, v] = [0.05 + rt() * 0.9, 0.08 + rt() ** 1.6 * 0.8];
        return [x + (-12 + u * 33 + v * 16) * s, y + (-39 - u * 5 + v * 18) * s];
    });
    // Wind has ribbed the roof's snow: each rib is lit along its top and shaded beneath.
    const rib = [0.32, 0.6, 0.82]
        .map((v, i) => {
            const at = (u: number, dv = 0) => P(-12 + u * 33 + (v + dv) * 16, -39 - u * 5 + (v + dv) * 18);
            const mid = 0.36 + i * 0.14;
            return `M${at(0.05)}Q${at(mid * 0.55, 0.05)} ${at(mid)}Q${at((mid + 0.94) / 2, -0.05)} ${at(0.94)}`;
        })
        .join("");
    const ribs = (colour: string, op: number, dy: number) =>
        `<path d="${rib}" fill="none" stroke="var(--${colour})" stroke-opacity="${op}" stroke-width="${f(1.3 * s)}" stroke-linecap="round" transform="translate(0 ${f(dy * s)})"/>`;
    const ripples = ribs("sky-mid", 0.06, 1) + ribs("moon", 0.1, 0);
    // Each window's glass is its own path, so each burns brightest at its own middle; one pane in two is a shade deeper.
    const wins = [0.1, 0.76]
        .map((u) => `<path class="window" d="${quad(u, u + 0.17, 8, 15)}" fill="url(#hearthCore)"/>`)
        .join("");
    const panes =
        [0.1, 0.76].map((u) => quad(u, u + 0.085, 11.5, 15) + quad(u + 0.085, u + 0.17, 8, 11.5)).join("") +
        `M${P(-10.5, -9.5)}h${f(3.5 * s)}v${f(-3.5 * s)}h${f(-3.5 * s)}ZM${P(-14, -6)}h${f(3.5 * s)}v${f(-3.5 * s)}h${f(-3.5 * s)}Z`;
    const lx = x + (2 + 0.68 * 32) * s;
    const ly = y - (15.5 + 0.68 * 5) * s;
    // The glass keeps a hint of the night: sky across each pane's upper corner, and one glint on the side of the moon.
    const sheen = [0.1, 0.76]
        .map((u) => `M${side(u + 0.05, 15)}L${side(u + 0.17, 15)}L${side(u + 0.17, 9.6)}Z`)
        .join("");
    const glint =
        [0.1, 0.76].map((u) => `M${side(u + 0.125, 14.1)}L${side(u + 0.15, 14.1)}`).join("") +
        `M${f(lx + 0.6 * s)} ${f(ly - 0.9 * s)}l${f(0.3 * s)} ${f(0.4 * s)}`;
    const door = quad(0.42, 0.58, 0, 13);
    const front = `M${P(-14, -6)}h${f(7 * s)}v${f(-7 * s)}h${f(-7 * s)}Z`;
    return `<radialGradient id="litdoor" href="#lamp" gradientUnits="userSpaceOnUse" cx="${f(lx)}" cy="${f(ly)}" r="${f(13 * s)}"/><g class="cottage">
        <ellipse class="hearth-glow" cx="${f(x + 14 * s)}" cy="${f(y - 12 * s)}" rx="${f(210 * s)}" ry="${f(125 * s)}" fill="url(#hearthSoft)"/>
        <ellipse cx="${f(x - lit * 14 * s)}" cy="${f(y + 1.5 * s)}" rx="${f(54 * s)}" ry="${f(7.5 * s)}" fill="url(#shadowSoft)"/>
        <ellipse cx="${f(x + 4 * s)}" cy="${f(y + 0.8 * s)}" rx="${f(36 * s)}" ry="${f(3.6 * s)}" fill="url(#contactAO)"/>
        <path d="M${P(2, 0)}L${P(34, -5)}L${P(34, -27)}L${P(2, -22)}Z" style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 22%)"/>
        <path d="${logs}" stroke="var(--shadow-scene)" stroke-opacity=".34" stroke-width="${f(0.7 * s)}"/>
        <path d="${logHi}" stroke="var(--bark-rim)" stroke-opacity=".26" stroke-width="${f(0.45 * s)}"/>${sideGrain}
        <path d="M${side(0, 22)}L${side(1, 22)}L${side(1, 12)}L${side(0, 12)}Z" fill="url(#eave)"/>
        <path d="M${P(-24, 0)}H${f(x + 2 * s)}V${f(y - 22 * s)}L${P(-11, -39)}L${P(-24, -22)}Z" style="fill:color-mix(in oklab, var(--bark), var(--near) 28%)"/>
        <path d="${frontLogs}" stroke="var(--bark-rim)" stroke-opacity=".1" stroke-width="${f(0.45 * s)}" transform="translate(0 ${f(-0.6 * s)})"/><path d="${frontLogs}" stroke="var(--shadow-scene)" stroke-opacity=".38" stroke-width="${f(0.7 * s)}"/>${frontGrain}
        <path d="M${P(-24, -22)}L${P(-11, -39)}L${P(2, -22)}L${P(2, -15)}L${P(-11, -31)}L${P(-24, -15)}Z" fill="url(#eave)"/>
        <g style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 40%)">${ends}</g>
        <g fill="var(--shadow-scene)" opacity=".32">${endDots}</g>${roof}${ripples}${glints(slope, 0.45 * s)}${chimney(P, s)}${wisp(P)}
        <g class="window" opacity=".78">
            <circle cx="${f(x + (2 + 0.185 * 32) * s)}" cy="${f(y - (11.5 + 0.185 * 5) * s)}" r="${f(11 * s)}" fill="url(#hearthGlow)"/>
            <circle cx="${f(x + (2 + 0.5 * 32) * s)}" cy="${f(y - (7 + 0.5 * 5) * s)}" r="${f(15 * s)}" fill="url(#hearthGlow)"/>
            <circle cx="${f(x + (2 + 0.845 * 32) * s)}" cy="${f(y - (11.5 + 0.845 * 5) * s)}" r="${f(11 * s)}" fill="url(#hearthGlow)"/>
            <circle cx="${f(x - 10.5 * s)}" cy="${f(y - 9.5 * s)}" r="${f(9 * s)}" fill="url(#hearthGlow)" opacity=".65"/>
        </g>
        ${wins}
        <path d="${[0.185, 0.845].map((u) => `M${side(u, 8)}L${side(u, 15)}`).join("")}M${side(0.1, 11.5)}L${side(0.27, 11.5)}M${side(0.76, 11.5)}L${side(0.93, 11.5)}" stroke="var(--bark)" stroke-width="${f(0.9 * s)}"/>
        <path d="M${side(0.08, 7.6)}L${side(0.29, 7.6)}M${side(0.74, 7.6)}L${side(0.95, 7.6)}" stroke="var(--bark-rim)" stroke-opacity=".35" stroke-width="${f(0.75 * s)}" stroke-linecap="round"/>
        <path class="window" d="${door}" fill="url(#hearthCore)"/>
        <path d="${quad(0.39, 0.42, 0, 14)}${quad(0.58, 0.61, 0, 14)}${quad(0.39, 0.61, 13, 14.5)}" fill="var(--bark)"/>
        <circle cx="${f(x + (2 + 0.55 * 32) * s)}" cy="${f(y - (6.2 + 0.55 * 5) * s)}" r="${f(0.55 * s)}" fill="var(--bark)"/>
        <path d="M${side(0.38, -0.5)}L${side(0.62, -0.5)}L${P(24, 1.5)}L${P(16, 2.5)}Z" style="fill:color-mix(in oklab, var(--far), var(--snow) 30%)"/>
        <path class="window" d="${front}" fill="url(#hearthCore)" opacity=".92"/><path d="${panes}" fill="var(--bark)" fill-opacity=".13"/><path d="${sheen}" fill="var(--moonlight)" fill-opacity=".17"/><path d="M${P(-10.5, -6)}v${f(-7 * s)}M${P(-14, -9.5)}h${f(7 * s)}" stroke="var(--bark)" stroke-width="${f(0.9 * s)}"/>
        <path d="M${P(-14.6, -5.6)}h${f(8.2 * s)}" stroke="var(--bark-rim)" stroke-opacity=".3" stroke-width="${f(0.75 * s)}" stroke-linecap="round"/>
        <circle class="window" cx="${f(x - 11 * s)}" cy="${f(y - 29 * s)}" r="${f(2.4 * s)}" fill="url(#hearthCore)" opacity=".8"/>
        <g fill="url(#drift)">
            <ellipse cx="${f(x - 14 * s)}" cy="${f(y + 1.2 * s)}" rx="${f(13 * s)}" ry="${f(2.2 * s)}"/>
            <ellipse cx="${f(x + 8 * s)}" cy="${f(y - 0.8 * s)}" rx="${f(8 * s)}" ry="${f(1.8 * s)}"/>
            <ellipse cx="${f(x + 30 * s)}" cy="${f(y - 4.2 * s)}" rx="${f(7 * s)}" ry="${f(1.6 * s)}"/>
        </g>
        <path d="M${side(0.68, -1)}v${f(-15 * s)}" stroke="var(--bark)" stroke-width="${f(1.3 * s)}"/>
        <path d="M${f(lx - 2.6 * s)} ${f(ly - 1.6 * s)}L${f(lx)} ${f(ly - 3.6 * s)}L${f(lx + 2.6 * s)} ${f(ly - 1.6 * s)}Z" fill="var(--bark)"/>
        <path d="${quad(0.3, 1, 3, 22)}${fringe}" fill="url(#litdoor)" fill-opacity=".6"/>
        <circle class="hearth-glow" cx="${f(lx)}" cy="${f(ly)}" r="${f(10 * s)}" fill="url(#hearthGlow)" opacity=".65"/>
        <circle class="lantern" cx="${f(lx)}" cy="${f(ly)}" r="${f(2 * s)}" fill="url(#hearthCore)"/>
        <path d="${glint}" stroke="var(--moon)" stroke-opacity=".75" stroke-width="${f(0.5 * s)}" stroke-linecap="round" fill="none"/>
    </g>`;
}

function hearthSpill({ x, s = 1 }: { x: number; s?: number }): string {
    const y = HORIZON + 46;
    const fan = (u: number, w: number, len: number) => {
        const bx = x + (2 + u * 32) * s;
        const by = y - u * 5 * s;
        return `M${f(bx - w * s)} ${f(by)}L${f(bx + w * s)} ${f(by - 1.2 * s)}L${f(bx + (w * 3 + len * 0.7) * s)} ${f(by + len * 0.75 * s)}L${f(bx + (len * 0.2 - w * 3) * s)} ${f(by + len * 0.85 * s)}Z`;
    };
    return `<path class="hearth-spill" d="${fan(0.5, 5, 70)}" fill="url(#spill)" filter="url(#soft)"/><path class="hearth-spill" d="${fan(0.18, 4, 34)}${fan(0.85, 4, 30)}" fill="url(#spill)" opacity=".6" filter="url(#blur6)"/>`;
}

export function paint(c: Composition): string {
    const rand = rng(c.seed ?? 7);
    const lit = (c.moon?.x ?? 1180) > W / 2 ? 1 : -1;
    // Optics extras draw from their own stream so the base layout matches the seed.
    const o = Boolean(c.optics);
    const moon = c.moon ?? { x: 1180, y: 170 };
    // Which way the moon lies from x, and the mirroring that turns a shape's lit side to face it.
    const toMoon = (x: number) => (x > moon.x ? -1 : 1);
    const face = (x: number) => toMoon(x) * lit;
    const ro = rng((c.seed ?? 7) + 999);
    const rw = rng((c.seed ?? 7) + 555);
    const rs = rng((c.seed ?? 7) + 777);
    // Surfaces draw from a stream of their own, so wear never moves what it is worn into.
    const rt = rng((c.seed ?? 7) + 333);
    const shapes = variants(rng((c.seed ?? 7) + 888), rng((c.seed ?? 7) + 444), lit);
    // Each midwood pine presses its own shade into the ground.
    const foot = `<ellipse cy="1" rx="38" ry="4" fill="url(#contactAO)"/>`;
    const groves =
        symbols("far", shapes.far) +
        symbols("back", shapes.back) +
        (["mid", "spire", "fir", "snag"] as const)
            .map((kind) =>
                symbols(
                    kind,
                    shapes[kind].map((body) => foot + body),
                ),
            )
            .join("");
    const grove: { body: string; x: number; y: number; w: number; h: number }[] = [];
    const deal = Object.fromEntries(Object.entries(COUNT).map(([kind, count]) => [kind, dealer(rs, count)])) as Record<
        Kind,
        (seam?: boolean) => number
    >;
    const pick = (kind: Kind, r: () => number, seam = false) => {
        spend(r, 1 + 4 * (PINE_TIERS + Math.floor(r() * 2)));
        return deal[kind](seam);
    };
    const pine = (kind: Kind, x: number, base: number, h: number, w: number, r: () => number, fill = "") => {
        const n = pick(kind, r, x < 0 && x > -SEAM);
        return use(kind + n, x, base, (face(x) * w) / 100, h / 100, fill);
    };
    const p = c.path ?? { to: 0.5, from: 0.5 };
    const grown = c.undergrowth ? undergrowth(p) : undefined;
    // Some trees stand a shade deeper in the wood than their neighbours.
    const tint = (fill: string) => (rs() < 0.35 ? ` fill="url(#${fill}Deep)"` : "");
    const opticDefs = !o
        ? ""
        : `
        <radialGradient id="moonGlow">${fade("moonlight", (t) => 0.4 * Math.exp(-9 * t) + 0.15 * (1 - t) ** 2, 14)}</radialGradient>
        <radialGradient id="wrap">${fade("moonlight", (t) => 0.38 * (1 - t) ** 2 * (1 + t))}</radialGradient>
        <linearGradient id="shaft" gradientUnits="userSpaceOnUse" x1="0" y1="${moon.y}" x2="0" y2="${H - 115}"><stop offset="0" stop-color="var(--moonlight)" stop-opacity="0"/><stop offset=".3" stop-color="var(--moonlight)" stop-opacity=".1"/><stop offset=".7" stop-color="var(--moonlight)" stop-opacity=".13"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity=".04"/></linearGradient>
        <radialGradient id="hearthSoft"><stop offset="0" stop-color="var(--hearth)" stop-opacity=".32"/><stop offset=".3" stop-color="var(--hearth)" stop-opacity=".14"/><stop offset=".65" stop-color="var(--hearth)" stop-opacity=".04"/><stop offset="1" stop-color="var(--hearth)" stop-opacity="0"/></radialGradient>
        <linearGradient id="spill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hearth)" stop-opacity=".45"/><stop offset="1" stop-color="var(--hearth)" stop-opacity="0"/></linearGradient>
        <linearGradient id="waterF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--sky-low), var(--moonlight) 22%)"/><stop offset=".5" style="stop-color:color-mix(in oklab, var(--sky-low), var(--sky-mid) 40%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--sky-top), var(--near) 20%)"/></linearGradient>
        ${["L", "R"].map((s) => `<linearGradient id="cyl${s}" x1="${s === "L" ? 0 : 1}" x2="${s === "L" ? 1 : 0}"><stop offset="0" style="stop-color:color-mix(in oklab, var(--bark), var(--near) 60%)"/><stop offset=".3" style="stop-color:color-mix(in oklab, var(--bark), var(--near) 22%)"/><stop offset=".55" stop-color="var(--bark)"/><stop offset=".72" style="stop-color:color-mix(in oklab, var(--bark), var(--near) 30%)"/><stop offset=".86" style="stop-color:color-mix(in oklab, var(--bark), var(--bark-rim) 22%)"/><stop offset=".95" style="stop-color:color-mix(in oklab, var(--bark), var(--bark-rim) 52%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--bark), var(--near) 30%)"/></linearGradient>`).join("")}
        ${["", "L"].map((s) => `<linearGradient id="rim${s}" x1="${s ? 1 : 0}" x2="${s ? 0 : 1}"><stop offset=".2" stop-color="var(--rim)" stop-opacity="0"/><stop offset=".8" stop-color="var(--rim)"/></linearGradient>`).join("")}
        <linearGradient id="cast" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--shadow-scene)" stop-opacity="0"/><stop offset=".04" stop-color="var(--shadow-scene)" stop-opacity=".5"/><stop offset=".4" stop-color="var(--shadow-scene)" stop-opacity=".2"/><stop offset="1" stop-color="var(--shadow-scene)" stop-opacity="0"/></linearGradient>
        ${[22, -22].map((cx, i) => `<radialGradient id="warm${i}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="-22" r="62"><stop offset="0" stop-color="var(--hearth)" stop-opacity=".42"/><stop offset=".45" stop-color="var(--hearth)" stop-opacity=".16"/><stop offset="1" stop-color="var(--hearth)" stop-opacity="0"/></radialGradient>`).join("")}
        <linearGradient id="eave" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="var(--shadow-scene)" stop-opacity=".56"/><stop offset="1" stop-color="var(--shadow-scene)" stop-opacity="0"/></linearGradient>
        <filter id="feather" x="-30%" y="-5%" width="160%" height="110%"><feGaussianBlur stdDeviation="10"/></filter>`;
    // The horizon stands at 0.6 of the pane, behind the ridge: down to there the air grows deeper, so the sky grows paler.
    const air = (at: number, from: string, to: string, k: number) =>
        `<stop offset="${at}" style="stop-color:color-mix(in oklab, var(--sky-${from}), var(--sky-${to}) ${k}%)"/>`;
    const heavens = [
        // Ozone takes a little orange out of the light overhead, which leaves the zenith a shade bluer.
        `<stop offset="0" style="stop-color:color-mix(in oklab, var(--sky-top), ${OZONE} 13%)"/>`,
        `<stop offset=".09" style="stop-color:color-mix(in oklab, var(--sky-top), ${OZONE} 7%)"/>`,
        air(0.19, "top", "mid", 30),
        air(0.29, "top", "mid", 72),
        air(0.35, "mid", "low", 6),
        air(0.41, "mid", "low", 30),
        air(0.47, "mid", "low", 60),
        air(0.54, "mid", "low", 86),
        air(0.62, "mid", "low", 100),
    ].join("");
    // Air thickens toward a tree's foot and thins toward its top, where the moon's side still catches light. One slanted
    // gradient holds both, so depth costs no shape of its own.
    const aerial = (id: string, body: string, foot: number, glow: number, light = "fog") => {
        const mix = (k: number, to: string) => `style="stop-color:color-mix(in oklab, ${body}, var(--${to}) ${k}%)"`;
        return `<linearGradient id="${id}" x1="${lit > 0 ? 0.3 : 0.7}" y1="1" x2="${lit > 0 ? 0.8 : 0.2}" y2=".1"><stop offset="0" ${mix(foot, "fog")}/><stop offset=".2" ${mix(foot * 0.55, "fog")}/><stop offset=".42" ${mix(foot * 0.16, "fog")}/><stop offset=".62" ${mix(0, "fog")}/><stop offset="1" ${mix(glow, light)}/></linearGradient>`;
    };
    const defs =
        opticDefs +
        `
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${heavens}</linearGradient>
        <radialGradient id="moonHalo"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".35"/><stop offset=".35" stop-color="var(--moonlight)" stop-opacity=".1"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <radialGradient id="hearthGlow"><stop offset="0" stop-color="var(--hearth-core)" stop-opacity=".62"/><stop offset=".2" stop-color="var(--hearth)" stop-opacity=".34"/><stop offset=".5" stop-color="var(--hearth)" stop-opacity=".1"/><stop offset="1" stop-color="var(--hearth)" stop-opacity="0"/></radialGradient>
        <radialGradient id="hearthCore" cx=".48" cy=".46" r=".65"><stop offset=".08" style="stop-color:color-mix(in oklab, var(--hearth-core), white 55%)"/><stop offset=".34" stop-color="var(--hearth-core)"/><stop offset=".68" stop-color="var(--hearth)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--hearth), var(--bark) 32%)"/></radialGradient>
        <radialGradient id="moonDisc" cx=".44" cy=".42" r=".62"><stop offset="0" stop-color="var(--moon)"/><stop offset=".76" stop-color="var(--moon)"/><stop offset=".94" style="stop-color:color-mix(in oklab, var(--moon), var(--moonlight) 35%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--moon), var(--sky-mid) 25%)" stop-opacity=".86"/></radialGradient>
        <radialGradient id="shadowSoft"><stop offset="0" stop-color="var(--shadow-scene)" stop-opacity=".46"/><stop offset=".58" stop-color="var(--shadow-scene)" stop-opacity=".22"/><stop offset="1" stop-color="var(--shadow-scene)" stop-opacity="0"/></radialGradient>
        <radialGradient id="contactAO"><stop offset="0" stop-color="var(--shadow-scene)" stop-opacity=".68"/><stop offset=".6" stop-color="var(--shadow-scene)" stop-opacity=".24"/><stop offset="1" stop-color="var(--shadow-scene)" stop-opacity="0"/></radialGradient>
        <radialGradient id="smokeGrad"><stop offset="0" stop-color="var(--fog)" stop-opacity=".52"/><stop offset=".52" stop-color="var(--fog)" stop-opacity=".22"/><stop offset="1" stop-color="var(--fog)" stop-opacity="0"/></radialGradient>
        <radialGradient id="dappleSpot"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".42"/><stop offset=".55" stop-color="var(--moonlight)" stop-opacity=".16"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <radialGradient id="glade"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".1"/><stop offset=".5" stop-color="var(--moonlight)" stop-opacity=".06"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <linearGradient id="haze" x1="0" y1="1" x2="0" y2="0">${fade("fog", (t) => 0.2 * (1 - t) ** 1.9)}</linearGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".14"/><stop offset=".55" stop-color="var(--moonlight)" stop-opacity=".05"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity=".12"/></linearGradient>
        <linearGradient id="pathFade" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--path)"/><stop offset="1" stop-color="var(--path)" stop-opacity=".15"/></linearGradient>
        ${["L", "R"].map((s) => `<linearGradient id="bark${s}" x1="${s === "L" ? 0 : 1}" x2="${s === "L" ? 1 : 0}"><stop offset="0" stop-color="var(--bark)"/><stop offset=".75" stop-color="var(--bark)"/><stop offset=".96" style="stop-color:color-mix(in oklab, var(--bark), var(--bark-rim) 45%)"/><stop offset="1" stop-color="var(--bark)"/></linearGradient>`).join("\n        ")}
        ${aerial("pineFar", "color-mix(in oklab, var(--far), var(--ridge) 42%)", 34, 26)}
        ${aerial("pineBack", "color-mix(in oklab, var(--far), var(--ridge) 16%)", 30, 20)}
        ${aerial("pineBackDeep", "color-mix(in oklab, var(--far), var(--mid) 14%)", 30, 14)}
        ${aerial("pineRear", "color-mix(in oklab, var(--mid), var(--far) 85%)", 38, 20)}
        ${aerial("pineWood", "var(--mid)", 20, 20, "leaf-lit")}
        ${aerial("pineNear", "color-mix(in oklab, var(--mid), var(--near) 48%)", 10, 16, "leaf-lit")}
        <linearGradient id="thicket" x2="0" y2="1">${[
            [0, 0, 0],
            [0.25, 0.12, 0],
            [0.5, 0.45, 0],
            [0.72, 0.76, 12],
            [0.86, 0.88, 50],
            [0.97, 1, 100],
        ]
            .map(
                ([at, a, k]) =>
                    `<stop offset="${at}" style="stop-color:color-mix(in oklab, color-mix(in oklab, var(--mid), var(--fog) 16%), var(--floor-far) ${k}%)" stop-opacity="${a}"/>`,
            )
            .join("")}</linearGradient>
        <linearGradient id="ridge" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--ridge), var(--sky-mid) 6%)"/><stop offset=".18" stop-color="var(--ridge)"/><stop offset=".4" style="stop-color:color-mix(in oklab, var(--ridge), var(--fog) 24%)"/></linearGradient>
        <linearGradient id="pineMid" x1="${lit > 0 ? 0 : 1}" x2="${lit > 0 ? 1 : 0}"><stop offset=".5" stop-color="var(--mid)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--mid), var(--leaf-lit) 45%)"/></linearGradient>
        <linearGradient id="blade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--grass-lit), var(--moonlight) 45%)"/><stop offset=".2" stop-color="var(--grass-lit)"/><stop offset=".55" stop-color="var(--moss)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--floor), var(--shadow-scene) 30%)"/></linearGradient>
        <radialGradient id="drift" cy=".42"><stop offset="0" style="stop-color:color-mix(in oklab, var(--snow), var(--moon) 40%)" stop-opacity=".1"/><stop offset=".6" stop-color="var(--snow)" stop-opacity=".05"/><stop offset="1" stop-color="var(--snow)" stop-opacity="0"/></radialGradient>
        <linearGradient id="snowFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--snow), var(--moonlight) 30%)"/><stop offset=".65" stop-color="var(--snow)" stop-opacity=".5"/><stop offset="1" stop-color="var(--snow)" stop-opacity=".15"/></linearGradient>
        <linearGradient id="snowRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--snow), var(--moonlight) 25%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--snow), var(--sky-mid) 45%)"/></linearGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--mid), var(--near) 30%)"/><stop offset=".3" style="stop-color:color-mix(in oklab, var(--sky-mid), var(--mid) 35%)"/><stop offset=".7" style="stop-color:color-mix(in oklab, var(--sky-low), var(--moonlight) 18%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--sky-mid), var(--sky-low) 40%)"/></linearGradient>
        <linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--snow), var(--sky-low) 62%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--sky-low), var(--sky-mid) 35%)"/></linearGradient>
        <linearGradient id="core" x1="0" y1="0" x2="0" y2="1"><stop offset=".6" style="stop-color:color-mix(in oklab, var(--leaf), var(--near) 55%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--leaf), var(--floor) 60%)"/></linearGradient>
        <linearGradient id="bough" x1="0" y1="0" x2="0" y2="1"><stop offset=".62" stop-color="var(--bark)"/><stop offset=".86" style="stop-color:color-mix(in oklab, var(--bark), var(--fog) 7%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--bark), var(--fog) 22%)"/></linearGradient>
        <linearGradient id="pineMidL" href="#pineMid" x1="${lit > 0 ? 1 : 0}" x2="${lit > 0 ? 0 : 1}"/>
        <radialGradient id="starHalo"><stop offset="0" stop-color="var(--star)" stop-opacity=".35"/><stop offset="1" stop-color="var(--star)" stop-opacity="0"/></radialGradient>
        <radialGradient id="petal" cy=".95" r=".95"><stop offset=".1" style="stop-color:color-mix(in oklab, var(--bloom), var(--moss) 6%)"/><stop offset=".5" style="stop-color:color-mix(in oklab, var(--bloom), var(--moss) 24%)"/><stop offset=".84" style="stop-color:color-mix(in oklab, var(--bloom), var(--moss) 34%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--bloom), var(--moonlight) 60%)"/></radialGradient>
        <radialGradient id="bloomGlow"><stop offset="0" stop-color="var(--bloom)" stop-opacity=".4"/><stop offset=".28" stop-color="var(--bloom)" stop-opacity=".18"/><stop offset=".6" stop-color="var(--bloom)" stop-opacity=".07"/><stop offset="1" stop-color="var(--bloom)" stop-opacity="0"/></radialGradient>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
        <filter id="blur2" x="-50%" y="-300%" width="200%" height="700%"><feGaussianBlur stdDeviation="1.4"/></filter>
        <filter id="blur6" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
        <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--floor-far)" stop-opacity="0"/><stop offset=".028" stop-color="var(--floor-far)" stop-opacity="1"/><stop offset=".36" stop-color="var(--floor)"/><stop offset="1" stop-color="var(--near)"/></linearGradient>
        <radialGradient id="rock" cx="${lit > 0 ? ".65" : ".35"}" cy=".26" r=".78"><stop offset="0" stop-color="var(--bark-rim)" stop-opacity=".24"/><stop offset=".5" stop-color="var(--floor)"/><stop offset="1" stop-color="var(--near)"/></radialGradient>`;

    const petals = [0, 72, 144, 216, 288]
        .map((a) => `<ellipse cy="-21.2" rx="1.8" ry="3.2" transform="rotate(${a} 0 -18)"/>`)
        .join("");
    const flower = `<symbol id="bloom" overflow="visible"><ellipse rx="25.6" ry="6.4" fill="url(#bloomGlow)" opacity=".7"/><circle cy="-18" r="28.8" fill="url(#bloomGlow)" opacity=".25"/><circle cy="-18" r="8.3" fill="url(#bloomGlow)"/><path d="M0 0q2-9 0-18" stroke="var(--moss)" stroke-width="1.2" fill="none"/><g fill="url(#petal)">${petals}</g><circle cy="-18" r="1.6" style="fill:color-mix(in oklab, var(--bloom), white 70%)"/></symbol>`;
    const band = (x: number) => 70 + x * 0.24;
    const haze = (y: number) => Math.max(0.15, 1 - (y / (HORIZON * 0.85)) ** 2 * 0.75);
    const clear = (x: number, y: number) => y < HORIZON * 0.85 && Math.hypot(x - moon.x, y - moon.y) > 170;
    let stars = `<ellipse cx="800" cy="${band(800)}" rx="1150" ry="88" transform="rotate(13.5 800 ${band(800)})" fill="var(--star)" opacity=".032" filter="url(#soft)"/>`;
    for (let i = 0; i < 240; i++) {
        const x = rand() * W;
        const y = i % 2 ? band(x) + (rand() + rand() + rand() - 1.5) * 60 : rand() ** 1.3 * HORIZON * 0.8;
        if (clear(x, y))
            stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.35 + rand() * 0.35)}" fill="var(--star)" opacity="${f((0.3 + rand() * 0.35) * haze(y))}"/>`;
    }
    for (let i = 0; i < 70; i++) {
        const x = rand() * W;
        const y = rand() ** 1.3 * HORIZON * 0.8;
        if (clear(x, y))
            stars += `<circle class="${i % 5 ? "star" : "star tw"}" style="--delay:-${f(rand() * 6)}s;--dur:${f(5 + rand() * 4)}s" cx="${f(x)}" cy="${f(y)}" r="${f(0.7 + rand() * 0.4)}" fill="var(--star)" opacity="${f(0.85 * haze(y))}"/>`;
    }
    let nearStars = "";
    for (let i = 0; i < 16; i++) {
        const x = rand() * W;
        const y = rand() ** 1.4 * HORIZON * 0.7;
        if (!clear(x, y)) continue;
        const r = 1.2 + rand() * 0.8;
        const tint = i % 3 === 0 ? "color-mix(in oklab, var(--star), var(--hearth) 30%)" : "var(--star)";
        const spikes =
            i < 3
                ? `<path d="M${f(x - r * 7)} ${f(y)}H${f(x + r * 7)}M${f(x)} ${f(y - r * 7)}V${f(y + r * 7)}" stroke="var(--star)" stroke-width=".5" opacity=".35"/>`
                : "";
        nearStars += `<g class="star tw" style="--delay:-${f(rand() * 8)}s;--dur:${f(6 + rand() * 5)}s" opacity="${f(haze(y))}"><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 5)}" fill="url(#starHalo)"/>${spikes}<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" style="fill:${tint}"/></g>`;
    }
    for (let i = 0; i < 200; i++) {
        const x = -WEST + rw() * WEST;
        const y = rw() ** 1.3 * HORIZON * 0.8;
        stars += `<circle class="${i % 5 ? "star" : "star tw"}" style="--delay:-${f(rw() * 6)}s;--dur:${f(5 + rw() * 4)}s" cx="${f(x)}" cy="${f(y)}" r="${f(0.35 + rw() * (i % 5 ? 0.35 : 0.7))}" fill="var(--star)" opacity="${f((0.4 + rw() * 0.45) * haze(y))}"/>`;
    }
    const mx0 = moon.x;
    const my0 = moon.y;
    const moonClip = `<clipPath id="moonClip"><circle cx="${mx0}" cy="${my0}" r="34"/></clipPath>`;
    const moonMaria = `<g clip-path="url(#moonClip)" style="fill:color-mix(in oklab, var(--sky-mid), var(--moonlight) 55%)">
        <path d="M${mx0 - 28} ${my0 - 18}Q${mx0 - 12} ${my0 - 28} ${mx0 + 4} ${my0 - 16}Q${mx0 + 2} ${my0 - 5} ${mx0 - 12} ${my0 - 2}Q${mx0 - 26} ${my0 - 4} ${mx0 - 28} ${my0 - 18}Z" opacity=".11"/>
        <path d="M${mx0 + 8} ${my0 - 12}Q${mx0 + 24} ${my0 - 10} ${mx0 + 30} ${my0 + 4}Q${mx0 + 20} ${my0 + 16} ${mx0 + 8} ${my0 + 10}Q${mx0 + 2} ${my0 - 1} ${mx0 + 8} ${my0 - 12}Z" opacity=".1"/>
        <path d="M${mx0 - 18} ${my0 + 14}Q${mx0 - 4} ${my0 + 10} ${mx0 + 10} ${my0 + 22}Q${mx0 + 2} ${my0 + 32} ${mx0 - 14} ${my0 + 28}Z" opacity=".08"/>
    </g>`;
    const sky = pane(
        "sky",
        0.03,
        `<rect x="${-WEST}" width="${W + WEST}" height="${H}" fill="url(#sky)"/>${stars}
         <g class="moon"><circle cx="${mx0}" cy="${my0}" r="${o ? 660 : 210}" fill="url(#${o ? "moonGlow" : "moonHalo"})"/><circle cx="${mx0}" cy="${my0}" r="62" fill="url(#moonHalo)" opacity=".75"/><circle cx="${mx0}" cy="${my0}" r="34" fill="url(#moonDisc)"/>${moonMaria}</g>
         <ellipse class="dawn-sun" cx="${mx0}" cy="${HORIZON - 20}" rx="520" ry="200" fill="url(#moonHalo)"/>
         ${o ? `<g class="dawn-cleft"><ellipse cx="${mx0}" cy="${HORIZON - 100}" rx="900" ry="400" fill="url(#wrap)"/><ellipse cx="${mx0}" cy="${HORIZON - 100}" rx="620" ry="270" fill="url(#moonGlow)"/><ellipse cx="${mx0}" cy="${HORIZON - 96}" rx="150" ry="36" fill="var(--moon)" filter="url(#soft)"/></g>` : ""}`,
        defs + groundDefs(rt) + weathered(rt, lit) + (grown?.defs ?? "") + groves + flower + moonClip,
    );
    const starsL = pane("stars", 0.07, nearStars);

    const farTree = (r: () => number) => (x: number) =>
        pine("far", x, HORIZON - 30 + r() * 30, 28 + r() * 30, 12 + r() * 8, r);
    const farPines =
        scan(-20, W + 20, () => 9 + rand() * 12, farTree(rand)) + scan(-WEST, -20, () => 9 + rw() * 12, farTree(rw));
    const ridgeL = pane(
        "ridge",
        0.08,
        `<path d="${ridge(rand, rw, HORIZON - 120, 70, 40, ROUGH.ridge, rs)}" fill="url(#ridge)" opacity=".8"/><g fill="url(#pineFar)">${farPines}</g>${o ? `<ellipse class="wrap" cx="${moon.x}" cy="${HORIZON - 110}" rx="540" ry="210" fill="url(#wrap)"/>` : ""}
         <rect x="${-WEST}" y="${HORIZON - 120}" width="${W + WEST}" height="230" fill="url(#haze)"/>`,
    );

    const home = c.cottage;
    const backPine = (r: () => number) => (x: number) => {
        const h = 90 + r() * 110;
        const fill = tint("pineBack");
        return pine("back", x, HORIZON + 40 + r() * 20, h, h * (0.32 + r() * 0.1), r, fill);
    };
    // An even row of pines once stood here; its draws are spent so everything after stays where it was.
    const oldRow =
        (r: () => number, gap = 0) =>
        (x: number) => {
            if (gap && home && Math.abs(x - home.x) < gap * (home.s ?? 1)) return "";
            spend(r, 3);
            tint("");
            pick("mid", r, x < 0 && x > -SEAM);
            return "";
        };
    const brushAt =
        (r: () => number, gap = 0) =>
        (x: number) =>
            gap && home && Math.abs(x - home.x) < gap * (home.s ?? 1)
                ? ""
                : `<ellipse cx="${f(x)}" cy="${f(HORIZON + 70 + r() * 8)}" rx="${f(16 + r() * 22)}" ry="${f(7 + r() * 9)}"/>`;
    const backPines =
        scan(-40, W + 40, () => 22 + rand() * 30, backPine(rand)) +
        scan(-WEST, -50, () => 22 + rw() * 30, backPine(rw));
    scan(-40, W + 40, () => 40 + rand() * 60, oldRow(rand, 80));
    scan(-WEST, -80, () => 40 + rw() * 60, oldRow(rw));
    const midPines = RANKS.flatMap((rank) =>
        STAND[rank].map(([kind, n, x, y, h, w]) => {
            grove.push({ body: shapes[kind][n], x, y, w, h });
            return use(
                kind + n,
                x,
                y,
                (face(x) * w) / 100,
                h / 100,
                rank === "pineWood" ? "" : ` fill="url(#${rank})"`,
            );
        }),
    ).join("");
    const brush =
        scan(-20, W + 20, () => 14 + rand() * 18, brushAt(rand, 40)) +
        scan(-WEST, -40, () => 14 + rw() * 18, brushAt(rw));
    // The floor's own edge, the west's included, and the ground the midwood stands on just below it.
    const wander = noise(rng((c.seed ?? 7) + 666));
    const line = [
        ...cubic([-WEST, HORIZON + 68], [-800, HORIZON + 78], [-400, HORIZON + 64], [0, HORIZON + 70], 32),
        ...cubic([0, HORIZON + 70], [400, HORIZON + 50], [1200, HORIZON + 90], [W, HORIZON + 60], 44).slice(1),
    ];
    const edge = `M${open(line.map(([x, y]): Point => [x, y - swell(x, wander)]))}`;
    const ground = `<path d="${edge} V${HORIZON + 180} H${-WEST}Z" transform="translate(0 4)" fill="var(--floor-far)"/>`;
    const pool = H - 115;
    const beams = (c.beams ?? [0.42, 0.55]).map((bx, i) => {
        const x = bx * W;
        const fx = x - lit * 200;
        const shaft = (dx: number, half: number, op: number) =>
            `<polygon points="${f(moon.x - half * 0.1)},${moon.y} ${f(moon.x + half * 0.1)},${moon.y} ${f(fx + dx + half)},${pool} ${f(fx + dx - half)},${pool}" opacity="${op}"/>`;
        const body = o
            ? `<g class="beam" style="--delay:-${i * 4}s" fill="url(#shaft)" filter="url(#feather)">${STRANDS.map((s) => shaft(...s)).join("")}</g>`
            : `<polygon class="beam" style="--delay:-${i * 4}s" points="${f(x - 35)},0 ${f(x + 35)},0 ${f(fx + 90)},${pool} ${f(fx - 90)},${pool}" fill="url(#beam)"/>`;
        return `${body}<ellipse cx="${f(fx)}" cy="${pool}" rx="320" ry="80" fill="url(#glade)"/>`;
    });
    const wrapMid = o
        ? `<ellipse class="wrap" cx="${moon.x}" cy="${HORIZON}" rx="440" ry="180" fill="url(#wrap)"/>`
        : "";
    const hearthWrap =
        o && home
            ? `<ellipse class="hearth-wrap" cx="${f(home.x + 20 * (home.s ?? 1))}" cy="${HORIZON + 20}" rx="${f(170 * (home.s ?? 1))}" ry="${f(100 * (home.s ?? 1))}" fill="url(#hearthSoft)"/>`
            : "";
    // Evenly spaced through one rise, so a puff is always leaving the chimney as the last one thins.
    const smokeSpecs: [dur: number, delay: number, drift: number, rx: number, ry: number][] = [
        [14, 0, 16, 6, 5],
        [14, 3.3, 11, 7.5, 6],
        [14, 7.2, 20, 7, 5.5],
        [14, 10.4, 13, 8, 6.5],
    ];
    const puffs = home
        ? smokeSpecs
              .map(([dur, delay, drift, rx, ry]) => {
                  const s = home.s ?? 1;
                  const [cx, cy] = [home.x + FLUE[0] * s, HORIZON + 46 + (FLUE[1] - 3) * s];
                  return sway(
                      cx,
                      cy,
                      "smoke",
                      `--dur:${dur}s;--delay:-${delay}s;--drift:${drift}`,
                      `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx * s)}" ry="${f(ry * s)}" fill="url(#smokeGrad)"/>`,
                  );
              })
              .join("")
        : "";
    const midL = pane(
        "midwood",
        0.2,
        `<g fill="url(#pineBack)">${backPines}</g><rect x="${-WEST}" y="${HORIZON - 80}" width="${W + WEST}" height="180" fill="url(#haze)"/>${wrapMid}<rect x="${-WEST}" y="${HORIZON - 5}" width="${W + WEST}" height="80" fill="url(#thicket)"/>${ground}${backed(`<g fill="url(#pineWood)">${midPines}</g>`, [-WEST, 320, W + WEST, 390])}<g fill="var(--mid)">${brush}</g><rect x="${-WEST}" y="${HORIZON - 30}" width="${W + WEST}" height="170" fill="url(#haze)"/>${hearthWrap}${grown?.mid ?? ""}${home ? cottage(home, o, lit, rt) : ""}`,
        "",
        puffs,
    );

    const [tx, fx] = [p.to * W, p.from * W];
    const pathAt = (y: number): [number, number, number] => {
        const t = Math.max(0, (y - HORIZON - 72) / (H - HORIZON - 72));
        const { x, half } = lane(p, t);
        return [x, half, t];
    };
    const offPath = (x: number, y: number, pad: number): boolean => {
        const [cx, hw] = pathAt(y);
        return Math.abs(x - cx) > hw + pad;
    };
    // Everything on the floor that a lantern can light; a shape's first path is its outline.
    const lights = grown?.lights ?? [];
    const catches: Piece[] = [...(grown?.lit ?? [])];
    const outlineOf = (body: string) => body.match(/ d="([^"]*)"/)?.[1] ?? "";
    const tuft = (x: number, y: number, s: number, r = rand, shown = true): string => {
        spend(r, 2 * (5 + Math.floor(r() * 4)));
        const body = stamp(shapes.tuft[deal.tuft()], x, y, rs() < 0.5 ? -s : s, s);
        if (!shown) return "";
        if (!lampLit(lights, [x, y])) return body;
        const id = `lt${catches.length}`;
        catches.push({ at: [x, y], half: 9 * s, d: `#${id}` });
        return body.replace("<path", `<path id="${id}"`);
    };
    const bloom = (x: number, y: number, s: number): string =>
        use("bloom", x, y, rs() < 0.5 ? -s : s, s, ` class="bloom" style="--delay:-${f(rand() * 9)}s"`);
    const pd = c.pond;
    const inPond = (px: number, py: number, pad = 0): boolean =>
        Boolean(pd && ((px - pd.x) / (pd.rx + pad)) ** 2 + ((py - pd.y) / (pd.rx * 0.2 + pad * 0.4)) ** 2 < 1);
    let wear = "";
    const stone = (x: number, y: number, r: number): string => {
        const sx = (face(x) * r) / 10;
        wear += use("wear", x, y, sx, r / 10);
        const body = stamp(shapes.stone[deal.stone()], x, y, sx, r / 10);
        catches.push({ at: [x, y], half: r * 1.2, d: outlineOf(body), solid: true });
        return body;
    };
    let grass = "";
    let blooms = "";
    for (let i = 0; i < 90; i++) {
        const y = HORIZON + 110 + rand() ** 0.7 * (H - HORIZON - 100);
        const [cx, hw, t] = pathAt(y);
        const s = 0.45 + t * 1.25;
        const x = i % 3 ? cx + (rand() < 0.5 ? -1 : 1) * (hw + (8 + rand() * 70) * s) : rand() * W;
        if (!offPath(x, y, 6 * s) || inPond(x, y, 10)) continue;
        // The open meadow stays quiet: only the path's own grass shows, and one cluster of flowers by the left trunk.
        grass += tuft(x, y, s, rand, i % 3 > 0);
        if (i % 6 === 1 && t > 0.25) {
            const flower = bloom(x, y, s);
            if (x < 380 && y > 900) blooms += flower;
        }
    }
    let stones = "";
    for (let i = 0; i < 6; i++) {
        const x = rand() * W;
        const y = HORIZON + 150 + rand() * 220;
        const r = 6 + (y - HORIZON) * 0.05 * (0.5 + rand());
        if (!offPath(x, y, r * 2) || inPond(x, y, r * 2)) continue;
        // The middle of the meadow is kept clear.
        if (x > 690 && x < 1000) deal.stone();
        else stones += stone(x, y, r);
    }
    const snowDrift = (x: number, y: number, rx: number): string =>
        stamp(shapes.drift[deal.drift()], x, y, (face(x) * rx) / 100, rx / 100);
    let drifts = "";
    for (let i = 0; i < 16; i++) {
        const y = HORIZON + 90 + rand() * (H - HORIZON - 90);
        const x = rand() * W;
        const rx = 60 + (y - HORIZON) * 0.6 * (0.6 + rand() * 0.6);
        if (offPath(x, y, rx * 0.3) && !inPond(x, y, 40)) {
            const drift = snowDrift(x, y, rx);
            if (i % 3) drifts += drift;
        }
    }
    const saps = (c.saplings ?? []).map(([x, y, h]) => {
        const body = shapes.mid[pick("mid", rand)];
        return { x, y, h, tree: (sy: number) => stamp(body, x, y, (face(x) * h * 0.56) / 100, (h * sy) / 100) };
    });
    const saplings = saps
        .map(
            ({ x, y, h, tree }) =>
                `<ellipse cx="${f(x - toMoon(x) * h * 0.26)}" cy="${f(y)}" rx="${f(h * 0.36)}" ry="${f(h * 0.055)}" fill="url(#shadowSoft)"/>` +
                `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(h * 0.22)}" ry="${f(h * 0.04)}" fill="url(#contactAO)"/>` +
                `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(h * 0.4)}" ry="${f(h * 0.08)}" fill="url(#drift)"/><g fill="url(#pineMid${face(x) < 0 ? "L" : ""})">${tree(1)}</g>`,
        )
        .join("");
    let pond = "";
    let pondDefs = "";
    let shimmer = "";
    if (pd) {
        const { x, y, rx } = pd;
        const ry = rx * 0.2;
        const halfW = (py: number) => rx * Math.sqrt(Math.max(0, 1 - ((py - y) / ry) ** 2));
        const pts: [number, number][] = Array.from({ length: 20 }, (_, k) => {
            const a = (k / 20) * Math.PI * 2;
            const j = 1 + (rand() - 0.5) * 0.1;
            return [x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j];
        });
        const lap = noise(rs, 14);
        const bank = Array.from({ length: 40 }, (_, k): Point => {
            const [p, q] = [pts[k >> 1], pts[((k + 1) >> 1) % 20]];
            const n = 1 + lap((k / 40) * 14) * 0.05 * ROUGH.ground;
            return [x + ((p[0] + q[0]) / 2 - x) * n, y + ((p[1] + q[1]) / 2 - y) * n];
        });
        const blob = closed(bank);
        const side = moon.x < x ? 1 : -1;
        const ix = x + side * rx * 0.3;
        const box = `filterUnits="userSpaceOnUse" x="${x - rx}" y="${y - ry * 1.1}" width="${rx * 2}" height="${ry * 2.2}"`;
        // The ice thins to nothing at its edge, so the water fades out beneath it.
        pondDefs = `<clipPath id="pondClip"><path d="${blob}"/></clipPath>
            <linearGradient id="deep" x2="0" y2="1"><stop offset=".3" stop-color="var(--near)" stop-opacity="0"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--sky-top), var(--near) 72%)" stop-opacity=".74"/></linearGradient>
            <linearGradient id="wet" x2="0" y2="1"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".3"/><stop offset=".45" stop-color="var(--sky-low)" stop-opacity=".12"/><stop offset="1" stop-color="var(--near)" stop-opacity=".6"/></linearGradient>
            <linearGradient id="iceEdge" gradientUnits="userSpaceOnUse" x1="${f(ix - side * rx * 0.12)}" x2="${f(ix + side * rx * 0.5)}" y1="${y}" y2="${y}">${[
                [0, 0],
                [0.35, 0.22],
                [0.7, 0.55],
                [1, 0.7],
            ]
                .map(
                    ([at, a]) =>
                        `<stop offset="${at}" style="stop-color:color-mix(in oklab, var(--snow), var(--sky-low) 72%)" stop-opacity="${a}"/>`,
                )
                .join("")}</linearGradient>
            <filter id="ripple" ${box}><feTurbulence type="fractalNoise" baseFrequency=".015 .14" numOctaves="2" seed="3" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="7" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur stdDeviation="1.7 .9" result="crisp"/><feGaussianBlur in="d" stdDeviation="5 1.6" result="soft"/><feFlood x="${x - rx}" y="${y + ry * 0.2}" width="${rx * 2}" height="${ry * 2}"/><feGaussianBlur stdDeviation="0 ${ry * 0.3}" result="near"/><feComposite in="crisp" in2="near" operator="out" result="far"/><feComposite in="soft" in2="near" operator="in"/><feComposite in2="far" operator="arithmetic" k2="1" k3="1"/></filter>`;
        // Far pines once stood here; their draws are spent so everything after stays where it was.
        scan(
            x - rx,
            x + rx,
            () => 12 + rand() * 16,
            () => {
                rand();
                pick("far", rand);
                return "";
            },
        );
        // A mirror flips each tree about its own foot, so the water shows it from as far up as the bank is near.
        // The snow, always after the first path, is lost in the water.
        const bare = (body: string) => body.slice(0, body.indexOf("/>") + 2);
        const facing = (toward: -1 | 1, trees: string) =>
            `<g fill="url(#pineMid${toward < 0 ? "L" : ""})">${trees}</g>`;
        const mirrored = (toward: -1 | 1) =>
            facing(
                toward,
                grove
                    .filter((t) => face(t.x) === toward && Math.abs(t.x - x) < rx + t.w / 2 && t.y + t.h > y - ry)
                    .map((t) => stamp(bare(t.body), t.x, t.y, (toward * t.w) / 100, -t.h / 100))
                    .join("") +
                    saps
                        .filter((s) => face(s.x) === toward && s.y < y)
                        .map((s) => s.tree(-1))
                        .join(""),
            );
        const refl = mirrored(1) + mirrored(-1) + (grown?.mirror ?? "");
        // Toward the viewer the sky breaks through the reflections in ever wider slivers.
        const rp = rng((c.seed ?? 7) + 222);
        const broken = Array.from({ length: 34 }, (_, k) => {
            const u = ((k + rp()) / 34) ** 0.8;
            const [cy, w, h] = [y - ry * 0.55 + u * ry * 1.45, 6 + u * 24 * (0.5 + rp()), 0.6 + u * 2.2];
            const cx = x + (rp() * 2 - 1) * halfW(cy);
            return `M${f(cx - w)} ${f(cy)}Q${f(cx)} ${f(cy - h)} ${f(cx + w)} ${f(cy)}Q${f(cx)} ${f(cy + h)} ${f(cx - w)} ${f(cy)}Z`;
        }).join("");
        // In the shallows the water shows its bed, bent by the same ripples.
        const bed = `<g fill="url(#earthDab)"><ellipse cx="${x - 85}" cy="${y + 30}" rx="100" ry="15"/><ellipse cx="${x + 40}" cy="${y + 34}" rx="90" ry="14"/></g>`;
        let edge = "";
        for (let k = 0; k <= 7; k++)
            edge += `${k ? "L" : "M"}${f(ix + (rand() - 0.5) * rx * 0.14 - side * Math.sin((k / 7) * Math.PI) * rx * 0.08)} ${f(y - ry * 1.3 + (k * ry * 2.6) / 7)}`;
        const ice = `${edge}L${f(x + side * rx * 1.3)} ${f(y + ry * 1.3)}L${f(x + side * rx * 1.3)} ${f(y - ry * 1.3)}Z`;
        let floes = "";
        for (let k = 0; k < 4; k++) {
            const cx = ix - side * (18 + rand() * rx * 0.3);
            const cy = y + (rand() - 0.5) * ry * 1.1;
            const r = 5 + rand() * 9;
            floes += `M${Array.from({ length: 5 }, (_, q) => `${f(cx + Math.cos(q * 1.26) * r * (0.7 + rand() * 0.5))} ${f(cy + Math.sin(q * 1.26) * r * 0.3)}`).join("L")}Z`;
        }
        let cracks = "";
        for (let k = 0; k < 5; k++) {
            const cx = ix + side * (10 + rand() * rx * 0.55);
            const cy = y + (rand() - 0.5) * ry * 1.4;
            cracks += `M${f(cx)} ${f(cy)}l${f(side * (8 + rand() * 16))} ${f((rand() - 0.5) * 6)}l${f(side * (6 + rand() * 12))} ${f((rand() - 0.5) * 5)}`;
        }
        const mx = Math.abs(moon.x - x) < rx * 0.75 ? moon.x : x - side * rx * 0.4;
        let flecks = "";
        for (let k = 0; k < 7; k++) {
            const fy = y + (rand() - 0.5) * ry * 1.4;
            const fx0 = mx + (rand() - 0.5) * rx * 0.7;
            if (Math.abs(fx0 - x) < halfW(fy) * 0.9 && (fx0 - ix) * side < -10)
                flecks += `<ellipse cx="${f(fx0)}" cy="${f(fy)}" rx="${f(1.5 + rand() * 2.5)}" ry=".9"/>`;
        }
        pond = `${o ? `<path d="${blob}" transform="translate(${x} ${y}) scale(1.05 1.22) translate(${-x} ${-y})" fill="var(--shadow-scene)" opacity=".5" filter="url(#blur6)"/>` : ""}
            <path d="${blob}" fill="url(#${o ? "waterF" : "water"})"/>
            <g clip-path="url(#pondClip)">
                <g opacity=".8" ${o ? 'filter="url(#ripple)"' : ""}>${bed}${refl}</g>
                <path d="${broken}" fill="url(#waterF)" opacity=".55"/>
                <path d="${blob}" fill="url(#deep)"/>
                ${o ? `<path d="${blob}" transform="translate(0 ${f(ry * 0.3)})" fill="none" stroke="var(--near)" stroke-width="10" opacity=".45" filter="url(#blur6)"/>` : ""}
                <ellipse cx="${f(mx)}" cy="${f(y)}" rx="${f(rx * 0.42)}" ry="${f(ry * 1.5)}" fill="url(#moonHalo)"/>
                <ellipse cx="${f(mx)}" cy="${f(y)}" rx="${f(rx * 0.05)}" ry="${f(ry * 0.85)}" fill="var(--moon)" opacity=".16" filter="url(#blur6)"/>
                <g fill="var(--snow)" opacity=".45">${flecks}</g>
                <g class="ice">
                <path d="${ice}" fill="url(#iceEdge)"/><ellipse cx="${f(ix + side * rx * 0.5)}" cy="${f(y + ry * 0.5)}" rx="${f(rx * 0.55)}" ry="${f(ry * 0.7)}" fill="url(#glade)"/>
                <ellipse cx="${f(ix + side * rx * 0.2)}" cy="${f(y + ry * 0.12)}" rx="${f(rx * 0.2)}" ry="${f(ry * 0.26)}" fill="url(#moonHalo)"/>
                <path d="${floes}" fill="url(#ice)" opacity=".6"/>
                </g>
                <path d="${cracks}" fill="none" stroke="var(--moonlight)" stroke-width=".7" opacity=".22"/>
            </g>
            ${o ? "" : `<path d="${blob}" fill="none" stroke="var(--near)" stroke-width="3" opacity=".45" filter="url(#blur2)"/>`}`;
        for (let k = 0; k < 9; k++) {
            const yy = y - ry * 0.75 + (k * ry * 1.5) / 8 + (rand() - 0.5) * 3;
            const w = (3 + rand() * 18) * (0.5 + 0.5 * Math.sin((Math.PI * k) / 8));
            const xx = mx + (rand() - 0.5) * 8;
            if (Math.abs(xx - x) + w <= halfW(yy) * 0.92)
                shimmer += `<ellipse class="shimmer" style="--delay:-${f(rand() * 7)}s" cx="${f(xx)}" cy="${f(yy)}" rx="${f(w)}" ry="1.4" fill="var(--moon)" opacity="${f(0.22 + rand() * 0.3)}"/>`;
        }
        for (const a of [0.12, 0.35, 0.6, 0.88]) {
            const [bx, by] = [x + Math.cos(Math.PI * a) * rx * 1.04, y + Math.sin(Math.PI * a) * ry * 1.35 + 6];
            grass += tuft(bx, by, 1.1);
            if (a === 0.35) continue;
            const flower = bloom(bx + 14, by + 4, 1.1);
            if (a === 0.88) blooms += flower;
        }
        for (const a of [1.08, 1.9, 0.5]) {
            const [sx, sy] = [x + Math.cos(Math.PI * a) * rx * 0.98, y + Math.sin(Math.PI * a) * ry * 1.05];
            const r = 6 + rand() * 5;
            const body = stone(sx, sy, r);
            // Wet to its shoulders: the sky lies along its top, the dark bank underneath, and the moon in one small glint.
            stones += `${body}<path d="${body.match(/ d="([^"]*)" fill="url\(#rock/)?.[1]}" fill="url(#wet)"/><ellipse cx="${f(sx + toMoon(sx) * r * 0.55)}" cy="${f(sy - r * 0.12)}" rx="${f(r * 0.24)}" ry="${f(r * 0.09)}" fill="var(--moon)" fill-opacity=".6"/>`;
        }
        for (const a of [1.2, 1.5, 1.75])
            grass += tuft(x + Math.cos(Math.PI * a) * rx * 0.95, y + Math.sin(Math.PI * a) * ry * 1.1, 0.55);
        for (let k = 0; k < 10; k++) {
            const a = ro() * 2;
            grass += tuft(
                x + Math.cos(Math.PI * a) * rx * (0.96 + ro() * 0.06),
                y + Math.sin(Math.PI * a) * ry * 1.08,
                0.45 + ro() * 0.35,
            );
        }
    }
    for (let i = 0; i < 70; i++) {
        const y = HORIZON + 110 + rw() ** 0.7 * (H - HORIZON - 100);
        const s = 0.45 + Math.max(0, (y - HORIZON - 72) / (H - HORIZON - 72)) * 1.25;
        grass += tuft(-WEST + rw() * (WEST - 40 * s), y, s, rw, i % 3 > 0);
    }
    for (let i = 0; i < 4; i++) {
        const y = HORIZON + 150 + rw() * 220;
        stones += stone(-WEST + rw() * (WEST - 40), y, 6 + (y - HORIZON) * 0.05 * (0.5 + rw()));
    }
    for (let i = 0; i < 12; i++) {
        const y = HORIZON + 90 + rw() * (H - HORIZON - 90);
        const rx = 60 + (y - HORIZON) * 0.6 * (0.6 + rw() * 0.6);
        drifts += snowDrift(-WEST + rw() * (WEST - rx), y, rx);
    }
    let seam = "";
    let cast = "";
    let dapple = "";
    if (o) {
        seam = `<g fill="url(#smokeGrad)" fill-opacity=".22">${Array.from({ length: 6 }, () => `<ellipse cx="${f(ro() * W)}" cy="${f(HORIZON + 66 + ro() * 30)}" rx="${f(210 + ro() * 220)}" ry="${f(34 + ro() * 8)}"/>`).join("")}</g>`;
        // A tree's shadow leaves its foot crisp, leans away from the moon, then spreads: three widths of one shape, laid
        // together at the foot and parting with distance.
        const shadow = (sx: number, sy: number, half: number, len: number, spread: number): string => {
            const ex = sx + (sx - moon.x) * 0.0027 * len;
            return `M${f(sx - half)} ${sy}L${f(sx + half)} ${sy}L${f(ex + spread)} ${f(sy + len)}L${f(ex - spread)} ${f(sy + len)}Z`;
        };
        const foot = HORIZON + 70;
        const casters: [x: number, half: number, len: number, spread: number][] = [
            ...(c.undergrowth ? ELDERS.map((x): [number, number, number, number] => [x, 24, 190, 62]) : []),
            ...grove
                .filter((t) => t.h > 270)
                .map((t): [number, number, number, number] => [t.x, 10, t.h * 0.42, t.w * 0.4]),
            ...(home
                ? [[home.x, 23 * (home.s ?? 1), 130, 44 * (home.s ?? 1)] as [number, number, number, number]]
                : []),
        ];
        const cone = (k: number, reach = 1) =>
            `<path d="${casters.map(([x, half, len, spread]) => shadow(x, foot, half * Math.min(1, k), len * reach, spread * k * reach)).join("")}"/>`;
        cast = `<g class="cast" fill="url(#cast)" filter="url(#blur6)">${cone(0.6, 0.3)}${cone(0.9)}${cone(1.7)}</g>`;
        dapple = `<g class="dapple" fill="url(#dappleSpot)">${Array.from({ length: 28 }, () => {
            const dy = HORIZON + 120 + ro() ** 0.8 * (H - HORIZON - 120);
            const dx = ro() * W;
            const r = 6 + (dy - HORIZON) * 0.045 * (0.5 + ro());
            return inPond(dx, dy, 10)
                ? ""
                : `<ellipse cx="${f(dx)}" cy="${f(dy)}" rx="${f(r * 2.1)}" ry="${f(r * 0.55)}" opacity="${f(0.3 + ro() * 0.35)}"/>`;
        })
            .filter((_, i) => i % 3)
            .join("")}</g>`;
    }
    // The trodden edge wanders more as it nears, and rejoins the frame and the wood exactly where it did.
    const verge = (r: () => number, wide: number, [a, b, c1, d]: [Point, Point, Point, Point]): Point[] => {
        const worn = noise(r);
        return cubic(a, b, c1, d, 16).map(([px, py], k): Point => {
            const t = Math.max(0, (py - HORIZON - 72) / (H - HORIZON - 72));
            return [px + (worn(k * 0.5 + 5) * (12 + Math.abs(wide) * 0.4) * ROUGH.ground + wide) * t ** 0.7, py];
        });
    };
    const far = HORIZON + 72;
    // Two wanderings of the same path, one wider and fainter, so its edge is worn soft and never one line.
    const trail = (r: () => number, wide: number, opacity: number): string => {
        const left = verge(r, -wide, [
            [fx - 260, H],
            [fx - 120, H - 150],
            [tx - 40, HORIZON + 130],
            [tx - 6, far],
        ]);
        const right = verge(r, wide, [
            [tx + 6, far],
            [tx + 50, HORIZON + 130],
            [fx + 140, H - 150],
            [fx + 260, H],
        ]);
        return `<path d="M${open(left)}L${open(right)}l0 40L${fx - 260} ${H + 40}Z" fill="url(#pathFade)" fill-opacity="${opacity}"/>`;
    };
    const trodden = `<g filter="url(#blur6)">${trail(rt, 44, 0.4)}${trail(rs, 0, 0.82)}</g>`;
    const worn = backed(
        relief(
            clods(rng((c.seed ?? 7) + 111), p, 46).filter((_, i) => i % 2),
            lit,
        ),
        [330, 690, 900, 310],
    );
    const laid = forestFloor(rt, {
        path: p,
        pond: pd,
        home,
        trunks: (c.trunks ?? []).map((t) => t.x),
        trees: c.undergrowth ? ELDERS : [],
        west: WEST,
    });
    const floorL = pane(
        "floor",
        0.35,
        `<path d="${edge} V${H} H${-WEST}Z" fill="url(#floorGrad)"/>
         ${seam}${laid.under}${trodden}${laid.over}${worn}
         ${dapple}${beams.join("")}<g>${drifts}</g>${pond}${stones}${backed(wear)}${c.undergrowth ? meadow(shapes) : ""}${saplings}${grown?.floorBack ?? ""}${pools(lights, [...catches, ...(grown?.rooted ?? [])])}<g fill="url(#blade)">${grass}</g>${backed(warmed(lights, catches), LAMPLIT)}${grown?.floor ?? ""}`,
        pondDefs,
    );
    // At the trees' own depth, so each shadow keeps to its tree's foot wherever the camera stands.
    const shadeL = pane("floor shade", 0.2, cast);
    const glowL = pane(
        "floor glow",
        0.35,
        `${home ? `<ellipse class="hearth-glow" cx="${f(home.x + (o ? 40 * (home.s ?? 1) : 0))}" cy="${HORIZON + 110}" rx="${f(110 * (home.s ?? 1))}" ry="${f(28 * (home.s ?? 1))}" fill="url(#hearthGlow)" fill-opacity=".85"/>` : ""}${o && home ? hearthSpill(home) : ""}${shimmer}${blooms}`,
    );

    const nearL =
        (c.trunks ?? [])
            .map((t, i) => {
                const [climbers, hung, hungLights] =
                    t.side === "r"
                        ? [grown?.right, grown?.hangRight, grown?.lightRight]
                        : [grown?.left, grown?.hangLeft, grown?.lightLeft];
                const { body, leaves } = trunk(t, rand, i, toMoon(t.x), o, rs, { hung, lights: hungLights, wear: rt });
                return pane(`near trunk-${t.side ?? "l"}`, 0.6, body + (climbers ?? ""), "", leaves);
            })
            .join("") +
        pane(
            "near canopy",
            0.6,
            "",
            "",
            (c.canopy ?? [])
                .map(([cx, cy, r], ci) => {
                    const crown = foliage({ id: `leafc${ci}`, at: [cx, cy], r }, rs, toMoon(cx));
                    return leafSway([cx, cy - r], 4 + ci, rand, crown);
                })
                .join(""),
        );

    const n = c.motes ?? 12;
    const particles = (
        cls: string,
        d: number,
        count: number,
        seed: number,
        [s0, s1]: [number, number],
        blur: number,
        op: number,
        mote?: { top: number; span: number; dy: number; west?: number },
    ) =>
        `<div class="layer ${cls}" style="--d:${d}">${Array.from({ length: count + (mote?.west ?? 0) }, (_, i) => {
            const r = rng(seed + i);
            const left = f(r() * 100 - (i < count ? 0 : 100));
            const top = f(mote ? mote.top + r() * mote.span : -10 + r() * 40);
            const dur = f(mote ? 13 + r() * 14 : 29 + r() * 19);
            const delay = f(r() * (mote ? 23 : 47));
            const dx = f((r() - 0.5) * (mote ? mote.dy * 1.5 : 120));
            const eddy = mote ? "" : `--eddy:${f((r() - 0.5) * 34)}px;`;
            const dy = mote ? `--dy:${-mote.dy}px;` : "";
            return `<span style="left:${left}%;top:${top}%;--dur:${dur}s;--delay:-${delay}s;--dx:${dx}px;${eddy}${dy}--s:${f(s0 + r() * (s1 - s0))};--b:${f(blur * (0.6 + r() * 0.8))}px;--o:${op}"></span>`;
        }).join("")}</div>`;
    const motesFar = particles("motes far", 0.22, n, 300, [0.3, 0.55], 0, 0.55, { top: 50, span: 14, dy: 14, west: n });
    const motesMid = particles("motes mid", 0.38, n, 100, [0.7, 1.2], 0, 0.85, { top: 55, span: 36, dy: 40 });
    const motesNear = particles("motes near", 0.8, Math.ceil(n / 4), 500, [2, 3.2], 2.2, 0.6, {
        top: 25,
        span: 65,
        dy: 90,
    });
    const snowMid = o ? particles("snowfall mid", 0.38, 5, 707, [0.8, 1.3], 0.6, 0.4) : "";
    const snowNear = o ? particles("snowfall near", 0.8, 2, 800, [2, 2.8], 1.4, 0.3) : "";

    return `<div class="wood${o ? " optics" : ""}" aria-hidden="true">${sky}${starsL}${ridgeL}<div class="fog fog-far" style="--d:0.12"></div>${midL}${motesFar}<div class="fog fog-mid" style="--d:0.28"></div>${floorL}${shadeL}${glowL}${motesMid}${snowMid}${nearL}${motesNear}${snowNear}<div class="fog fog-near" style="--d:0.62"></div><div class="vignette"></div><svg class="grain"><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0"/></filter><rect width="100%" height="100%" filter="url(#grain)"/></svg></div>`;
}
