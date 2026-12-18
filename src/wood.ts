// The wood: eight depth layers painted in inline SVG, so the site ships it with no image request.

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
    path?: { from: number; to: number };
    pond?: { x: number; y: number; rx: number };
    saplings?: [number, number, number][];
    beams?: number[];
    motes?: number;
    trunks?: Trunk[];
    canopy?: [number, number, number][];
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
    motes: 8,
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

function rng(seed: number): () => number {
    return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const f = (n: number): number => Math.round(n * 10) / 10;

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

function pine(x: number, base: number, h: number, w: number, rand: () => number, snow = 0, lit = 1): string {
    const n = 4 + Math.floor(rand() * 2);
    let d = "";
    let sd = "";
    let sh = "";
    const lean = (rand() - 0.5) * w * 0.08;
    for (let k = 0; k < n; k++) {
        const top = base - h + h * (k / n) * 0.74;
        const bot = base - h + h * ((k + 1) / n) * 0.9;
        const hw = (w / 2) * (0.36 + (0.64 * (k + 1)) / n) * (0.9 + rand() * 0.2);
        // Subtle organic asymmetry: left/right bough reach and slight tip lift vary per tier.
        const asym = 0.88 + rand() * 0.24;
        const hwL = hw * asym;
        const hwR = hw * (2 - asym);
        const dh = bot - top;
        const sag = dh * (0.14 + (k / n) * 0.06);
        const curlL = dh * (0.08 + rand() * 0.06);
        const curlR = dh * (0.08 + rand() * 0.06);
        const tx = x + lean * (1 - k / n);
        const litHw = lit > 0 ? hwR : hwL;
        const litCurl = lit > 0 ? curlR : curlL;
        const shHw = lit > 0 ? hwL : hwR;
        sd += `M${f(tx)} ${f(top)}Q${f(tx + lit * litHw * 0.42)} ${f(top + dh * 0.56)} ${f(tx + lit * litHw * 0.92)} ${f(bot - litCurl * 1.35)}Q${f(tx + lit * litHw * 0.54)} ${f(top + dh * 0.7)} ${f(tx + lit * litHw * 0.05)} ${f(top + dh * 0.2)}Z`;
        sh += `M${f(tx)} ${f(top)}Q${f(tx - lit * shHw * 0.28)} ${f(top + dh * 0.4)} ${f(tx - lit * shHw * 0.52)} ${f(top + dh * 0.6)}Q${f(tx - lit * shHw * 0.18)} ${f(top + dh * 0.42)} ${f(tx)} ${f(top + dh * 0.24)}Z`;
        d += `M${f(tx)} ${f(top)}Q${f(tx - hwL * 0.42)} ${f(top + dh * 0.58)} ${f(tx - hwL)} ${f(bot - curlL)}C${f(tx - hwL * 0.45)} ${f(bot + sag)} ${f(tx + hwR * 0.45)} ${f(bot + sag)} ${f(tx + hwR)} ${f(bot - curlR)}Q${f(tx + hwR * 0.42)} ${f(top + dh * 0.58)} ${f(tx)} ${f(top)}Z`;
    }
    const tw = Math.max(1.5, w * 0.06);
    const tree = `<path d="${d}M${f(x - tw)} ${f(base - h * 0.08)}h${f(tw * 2)}v${f(h * 0.08 + 4)}h${f(-tw * 2)}Z"/>`;
    if (!snow) return tree;
    return (
        tree +
        `<path d="${sd}" fill="url(#snowFace)" opacity="${snow}"/>` +
        (snow > 0.3 ? `<path d="${sh}" fill="url(#snowFace)" opacity="${f(snow * 0.3)}"/>` : "")
    );
}

function foliage(cx: number, cy: number, r: number, rand: () => number, lit: number, o: boolean): string {
    if (o) return boughs(cx, cy, r, rand, lit);
    let back = "";
    let body = "";
    for (let i = 0; i < 14; i++) {
        const a = rand() * Math.PI * 2;
        const d = rand() * r * 0.75;
        const ex = cx + Math.cos(a) * d;
        const ey = cy + Math.sin(a) * d * 0.55;
        const rx = r * (0.2 + rand() * 0.2);
        const ry = rx * (0.72 + rand() * 0.16);
        back += `<ellipse cx="${f(ex + lit * rx * 0.22)}" cy="${f(ey - ry * 0.26)}" rx="${f(rx)}" ry="${f(ry)}"/>`;
        body += `<ellipse cx="${f(ex - lit * rx * 0.06)}" cy="${f(ey + ry * 0.06)}" rx="${f(rx)}" ry="${f(ry)}"/>`;
    }
    return `<g fill="var(--leaf-lit)" opacity=".42">${back}</g><g fill="var(--leaf)">${body}</g>`;
}

// Asymmetric big–medium–small bough massing with natural sky-hole breathing room and crisp moonlit rims.
function boughs(cx: number, cy: number, r: number, rand: () => number, lit: number): string {
    let rim = "";
    let body = "";
    let core = "";
    let frost = "";
    // Big primary masses, medium extensions, and small outer sprigs keep silhouettes organic instead of solid blobs.
    const tiers: [count: number, dist: [number, number], rad: [number, number], lobes: number][] = [
        [2, [0.06, 0.28], [0.34, 0.46], 4],
        [4, [0.36, 0.68], [0.2, 0.3], 4],
        [5, [0.58, 0.92], [0.1, 0.17], 2],
    ];
    const addCluster = (ccx: number, ccy: number, cr: number, lobes: number) => {
        for (let j = 0; j < lobes; j++) {
            const b = rand() * Math.PI * 2;
            const ex = ccx + Math.cos(b) * cr * 0.58 * rand();
            const ey = ccy + Math.sin(b) * cr * 0.38 * rand();
            const rx = cr * (0.44 + rand() * 0.32);
            const ry = rx * (0.6 + rand() * 0.22);
            if ((ex - cx) * lit > -r * 0.12 && ey < cy + r * 0.18)
                rim += `<ellipse cx="${f(ex + lit * rx * 0.16)}" cy="${f(ey - ry * 0.18)}" rx="${f(rx)}" ry="${f(ry)}"/>`;
            body += `<ellipse cx="${f(ex)}" cy="${f(ey)}" rx="${f(rx)}" ry="${f(ry)}"/>`;
            if (ey < ccy + cr * 0.05 && (ex - ccx) * lit > -cr * 0.18)
                frost += `<path d="M${f(ex - rx * 0.55)} ${f(ey - ry * 0.62)}Q${f(ex + lit * rx * 0.18)} ${f(ey - ry * 1.02)} ${f(ex + rx * 0.58)} ${f(ey - ry * 0.58)}Q${f(ex + lit * rx * 0.12)} ${f(ey - ry * 0.78)} ${f(ex - rx * 0.55)} ${f(ey - ry * 0.62)}Z"/>`;
            core += `<ellipse cx="${f(ex - lit * rx * 0.16)}" cy="${f(ey + ry * 0.22)}" rx="${f(rx * 0.68)}" ry="${f(ry * 0.56)}"/>`;
        }
    };
    for (const [count, [d0, d1], [r0, r1], lobes] of tiers) {
        for (let c = 0; c < count; c++) {
            const a = ((c + rand() * 0.65) / count) * Math.PI * 2;
            const d = r * (d0 + rand() * (d1 - d0));
            addCluster(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.56, r * (r0 + rand() * (r1 - r0)), lobes);
        }
    }
    return `<g fill="var(--leaf-lit)" opacity=".46">${rim}</g><g fill="var(--leaf)">${body}</g><g style="fill:color-mix(in oklab, var(--leaf), var(--near) 55%)" opacity=".72">${core}</g><g class="frost" fill="var(--snow)" opacity=".48">${frost}</g>`;
}

// One outline for the frame and the west, so they never overlap; the frame's points draw first and keep their seed.
function ridge(rand: () => number, rw: () => number, y: number, amp: number, step: number): string {
    const at = (r: () => number, x: number) => ` L${x} ${f(y - r() * amp - Math.sin(x / 310) * amp * 0.6)}`;
    const d = scan(
        0,
        W + step + 1,
        () => step,
        (x) => at(rand, x),
    );
    const west = scan(
        -WEST,
        0,
        () => step,
        (x) => at(rw, x),
    );
    return `M${-WEST} ${H}${west}${d} L${W} ${H}Z`;
}

// Prime-ratio durations prevent sibling boughs from locking into a metronomic phase.
const SWAY_PRIMES = [11.3, 13.7, 17.3, 19.1, 23.3, 15.7, 21.1, 12.7];
const leafSway = (
    ox: number,
    oy: number,
    cx: number,
    cy: number,
    r: number,
    rand: () => number,
    lit: number,
    o: boolean,
    idx = 0,
) =>
    sway(
        ox,
        oy,
        "leaf",
        `--sway:${SWAY_PRIMES[idx % SWAY_PRIMES.length]}s;--delay:-${f(rand() * 11)}s`,
        foliage(cx, cy, r, rand, lit, o),
    );

function trunk(
    { x, w, lean = 0, side = "l", branches = [] }: Trunk,
    rand: () => number,
    i: number,
    lit: number,
    o: boolean,
): { body: string; leaves: string } {
    const pts = 22;
    const L: string[] = [];
    const R: string[] = [];
    for (let k = 0; k <= pts; k++) {
        const t = k / pts;
        const y = H + 40 - t * (H + 120);
        const cx = x + lean * t * t * 160 + Math.sin(t * 5 + i) * 6;
        const flare = t < 0.12 ? (1 - t / 0.12) ** 2 * w * 0.9 : 0;
        const hw = (w / 2) * (1 - 0.32 * t) + flare + (rand() - 0.5) * 2.5;
        L.push(`${f(cx - hw)},${f(y)}`);
        R.unshift(`${f(cx + hw)},${f(y)}`);
    }
    const grad = (o ? "cyl" : "bark") + (side === "l" ? "L" : "R");
    let out = `<polygon fill="url(#${grad})" points="${L.join(" ")} ${R.join(" ")}"/>`;
    for (let g = 0; g < 3; g++) {
        const gx = x + (rand() - 0.5) * w * 0.5;
        out += `<path d="M${f(gx)} ${H} C${f(gx + 6)} ${H * 0.6} ${f(gx - 6 + lean * 40)} ${H * 0.3} ${f(gx + lean * 140)} -60" stroke="var(--shadow-scene)" stroke-opacity=".28" stroke-width="${f(1 + rand() * 2)}" fill="none"/>`;
    }
    let leaves = "";
    for (const [bi, b] of branches.entries()) {
        const by = H * b.y;
        const bx = x + lean * (1 - b.y) ** 2 * 160;
        const dir = side === "l" ? 1 : -1;
        const ex = bx + dir * b.len;
        const ey = by - b.len * (b.rise ?? 0.35);
        const bw = b.w ?? w * 0.12;
        const mx0 = (bx + ex) / 2;
        const my0 = (by + ey) / 2 + b.len * 0.08;
        out += `<path d="M${f(bx)} ${f(by - bw)} Q${f(mx0)} ${f(my0 - bw * 0.8)} ${f(ex)} ${f(ey)} Q${f(mx0)} ${f(my0 + bw * 0.5)} ${f(bx)} ${f(by + bw)}Z" fill="var(--bark)"/>`;
        if (o)
            out += `<path d="M${f(mx0)} ${f(my0 - bw * 0.3)}q${f(dir * b.len * 0.12)} ${f(-b.len * 0.18)} ${f(dir * b.len * 0.3)} ${f(-b.len * 0.32)}m${f(-dir * b.len * 0.14)} ${f(b.len * 0.12)}l${f(-dir * b.len * 0.04)} ${f(-b.len * 0.16)}" stroke="var(--bark)" stroke-width="${f(Math.max(2, bw * 0.3))}" stroke-linecap="round" fill="none"/>`;
        leaves += leafSway(ex, ey + 40, ex, ey, b.len * 0.55, rand, lit, o, i * 2 + bi);
    }
    out = `<ellipse cx="${f(x - lit * 56)}" cy="${H - 6}" rx="${f(w * 2.1)}" ry="24" fill="url(#shadowSoft)"/>${out}`;
    if (o) out += `<ellipse cx="${f(x)}" cy="${H - 3}" rx="${f(w * 1.15)}" ry="16" fill="url(#contactAO)"/>`;
    return { body: out, leaves };
}

function cottage({ x, s = 1 }: { x: number; s?: number }, o: boolean, lit = 1): string {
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
    const chimneyCourses = [45, 48, 51].map((v) => `M${P(22, -v)}L${P(28, -(v + 1))}`).join("");
    const roof = `
        <path d="M${P(-25, 0.5)}H${f(x + 2 * s)}L${P(34, -4.5)}L${P(34, -2)}L${P(2, 3)}H${f(x - 25 * s)}Z" fill="var(--far)"/>
        <path d="M${P(-18, 0.8)}v${f(1.8 * s)}M${P(-9, 0.8)}v${f(1.8 * s)}M${P(12, -0.8)}v${f(1.8 * s)}M${P(23, -2.5)}v${f(1.8 * s)}" stroke="var(--shadow-scene)" stroke-opacity=".35" stroke-width="${f(0.55 * s)}"/>
        <path d="M${P(-26.8, -19.2)}L${P(-11, -39.2)}L${P(4.2, -19.8)}" stroke="var(--bark)" stroke-width="${f(1.6 * s)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M${P(-12, -39)}L${P(21, -44)}L${P(37, -26)}L${P(4, -21)}Z" fill="url(#snowRoof)"/>
        <path d="M${P(4, -21)}L${P(37, -26)}L${P(37, -24)}Q${P(30, -20.8)} ${P(28, -23.4)}Q${P(22, -19.8)} ${P(18, -21.8)}Q${P(11, -17.8)} ${P(8, -20.4)}Q${P(5, -18.4)} ${P(4, -19)}Z" fill="var(--snow)" opacity=".96"/>
        <path d="M${P(-12, -39)}L${P(21, -44)}" stroke="var(--snow)" stroke-width="${f(1.8 * s)}" stroke-linecap="round"/>
        <path d="M${P(-27, -20)}L${P(-11, -40.5)}L${P(4.5, -20.5)}" stroke="var(--snow)" stroke-width="${f(2.4 * s)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M${P(22, -42)}L${P(28, -43)}L${P(28, -54)}L${P(22, -53)}Z" fill="var(--far)"/>
        <path d="${chimneyCourses}" stroke="var(--shadow-scene)" stroke-opacity=".34" stroke-width="${f(0.5 * s)}"/>
        <path d="M${P(21.2, -52.8)}L${P(28.8, -54)}L${P(28.8, -55.2)}L${P(21.2, -54)}Z" style="fill:color-mix(in oklab, var(--far), var(--near) 35%)"/>
        <path d="M${P(21, -54)}Q${P(25, -56.4)} ${P(29.4, -55)}L${P(29.8, -53.8)}L${P(21.4, -52.8)}Z" fill="var(--snow)"/>`;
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
        <path d="M${P(2, 0)}V${f(y - 22 * s)}" stroke="var(--bark-rim)" stroke-width="${f(0.8 * s)}" opacity=".35"/>${roof}
        <circle class="window" cx="${f(x - 11 * s)}" cy="${f(y - 29 * s)}" r="${f(2.6 * s)}" fill="var(--hearth)"/>
        <path class="window" d="M${P(-16, 0)}v${f(-12 * s)}a${f(5 * s)} ${f(5 * s)} 0 0 1 ${f(10 * s)} 0v${f(12 * s)}Z" fill="var(--hearth)" opacity=".92"/>
        <rect class="window" x="${f(x - 3 * s)}" y="${f(y - 15 * s)}" width="${f(3.5 * s)}" height="${f(7 * s)}" rx="${f(0.6 * s)}" fill="var(--hearth)" opacity=".85"/>
        ${sideWin(0.18, 0.42)}${sideWin(0.6, 0.84)}
        <path d="M${P(-30, 4)}v${f(-17 * s)}" stroke="var(--bark)" stroke-width="${f(1.4 * s)}"/>
        <circle class="lantern" cx="${f(x - 30 * s)}" cy="${f(y - 13.5 * s)}" r="${f(2.4 * s)}" fill="var(--hearth)"/>
    </g>`;
    }
    const wins = quad(0.1, 0.27, 8, 15) + quad(0.76, 0.93, 8, 15);
    const door = quad(0.42, 0.58, 0, 13);
    const front = `M${P(-14, -6)}h${f(7 * s)}v${f(-7 * s)}h${f(-7 * s)}Z`;
    const lx = x + (2 + 0.68 * 32) * s;
    const ly = y - (15.5 + 0.68 * 5) * s;
    return `<g class="cottage">
        <ellipse class="hearth-glow" cx="${f(x + 14 * s)}" cy="${f(y - 12 * s)}" rx="${f(210 * s)}" ry="${f(125 * s)}" fill="url(#hearthSoft)"/>
        <ellipse cx="${f(x - lit * 14 * s)}" cy="${f(y + 1.5 * s)}" rx="${f(54 * s)}" ry="${f(7.5 * s)}" fill="url(#shadowSoft)"/>
        <ellipse cx="${f(x + 4 * s)}" cy="${f(y + 0.8 * s)}" rx="${f(36 * s)}" ry="${f(3.6 * s)}" fill="url(#contactAO)"/>
        <path d="M${P(2, 0)}L${P(34, -5)}L${P(34, -27)}L${P(2, -22)}Z" style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 22%)"/>
        <path d="${logs}" stroke="var(--shadow-scene)" stroke-opacity=".34" stroke-width="${f(0.7 * s)}"/>
        <path d="${logHi}" stroke="var(--bark-rim)" stroke-opacity=".14" stroke-width="${f(0.45 * s)}"/>
        <path d="M${side(0, 22)}L${side(1, 22)}L${side(1, 17)}L${side(0, 17)}Z" fill="var(--shadow-scene)" opacity=".38"/>
        <path d="M${P(-24, 0)}H${f(x + 2 * s)}V${f(y - 22 * s)}L${P(-11, -39)}L${P(-24, -22)}Z" style="fill:color-mix(in oklab, var(--bark), var(--near) 28%)"/>
        <path d="${frontLogs}" stroke="var(--shadow-scene)" stroke-opacity=".38" stroke-width="${f(0.7 * s)}"/>
        <path d="M${P(-24, -22)}L${P(-11, -39)}L${P(2, -22)}L${P(2, -18)}L${P(-11, -34)}L${P(-24, -18)}Z" fill="var(--shadow-scene)" opacity=".34"/>
        <g style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 40%)">${ends}</g>
        <g fill="var(--shadow-scene)" opacity=".32">${endDots}</g>${roof}
        <g class="window" opacity=".78">
            <circle cx="${f(x + (2 + 0.185 * 32) * s)}" cy="${f(y - (11.5 + 0.185 * 5) * s)}" r="${f(11 * s)}" fill="url(#hearthGlow)"/>
            <circle cx="${f(x + (2 + 0.5 * 32) * s)}" cy="${f(y - (7 + 0.5 * 5) * s)}" r="${f(15 * s)}" fill="url(#hearthGlow)"/>
            <circle cx="${f(x + (2 + 0.845 * 32) * s)}" cy="${f(y - (11.5 + 0.845 * 5) * s)}" r="${f(11 * s)}" fill="url(#hearthGlow)"/>
            <circle cx="${f(x - 10.5 * s)}" cy="${f(y - 9.5 * s)}" r="${f(9 * s)}" fill="url(#hearthGlow)" opacity=".65"/>
        </g>
        <path class="window" d="${wins}" fill="url(#hearthCore)"/>
        <path d="${[0.185, 0.845].map((u) => `M${side(u, 8)}L${side(u, 15)}`).join("")}M${side(0.1, 11.5)}L${side(0.27, 11.5)}M${side(0.76, 11.5)}L${side(0.93, 11.5)}" stroke="var(--bark)" stroke-width="${f(0.9 * s)}"/>
        <path d="M${side(0.08, 7.6)}L${side(0.29, 7.6)}M${side(0.74, 7.6)}L${side(0.95, 7.6)}" stroke="var(--bark-rim)" stroke-opacity=".35" stroke-width="${f(0.75 * s)}" stroke-linecap="round"/>
        <path class="window" d="${door}" fill="url(#hearthCore)"/>
        <path d="${quad(0.39, 0.42, 0, 14)}${quad(0.58, 0.61, 0, 14)}${quad(0.39, 0.61, 13, 14.5)}" fill="var(--bark)"/>
        <circle cx="${f(x + (2 + 0.55 * 32) * s)}" cy="${f(y - (6.2 + 0.55 * 5) * s)}" r="${f(0.55 * s)}" fill="var(--bark)"/>
        <path d="M${side(0.38, -0.5)}L${side(0.62, -0.5)}L${P(24, 1.5)}L${P(16, 2.5)}Z" style="fill:color-mix(in oklab, var(--far), var(--snow) 30%)"/>
        <path class="window" d="${front}" fill="url(#hearthCore)" opacity=".82"/><path d="M${P(-10.5, -6)}v${f(-7 * s)}M${P(-14, -9.5)}h${f(7 * s)}" stroke="var(--bark)" stroke-width="${f(0.9 * s)}"/>
        <path d="M${P(-14.6, -5.6)}h${f(8.2 * s)}" stroke="var(--bark-rim)" stroke-opacity=".3" stroke-width="${f(0.75 * s)}" stroke-linecap="round"/>
        <circle class="window" cx="${f(x - 11 * s)}" cy="${f(y - 29 * s)}" r="${f(2.4 * s)}" fill="url(#hearthCore)" opacity=".8"/>
        <g fill="url(#drift)">
            <ellipse cx="${f(x - 14 * s)}" cy="${f(y + 1.2 * s)}" rx="${f(13 * s)}" ry="${f(2.2 * s)}"/>
            <ellipse cx="${f(x + 8 * s)}" cy="${f(y - 0.8 * s)}" rx="${f(8 * s)}" ry="${f(1.8 * s)}"/>
            <ellipse cx="${f(x + 30 * s)}" cy="${f(y - 4.2 * s)}" rx="${f(7 * s)}" ry="${f(1.6 * s)}"/>
        </g>
        <path d="M${side(0.68, -1)}v${f(-15 * s)}" stroke="var(--bark)" stroke-width="${f(1.3 * s)}"/>
        <path d="M${f(lx - 2.6 * s)} ${f(ly - 1.6 * s)}L${f(lx)} ${f(ly - 3.6 * s)}L${f(lx + 2.6 * s)} ${f(ly - 1.6 * s)}Z" fill="var(--bark)"/>
        <circle class="hearth-glow" cx="${f(lx)}" cy="${f(ly)}" r="${f(10 * s)}" fill="url(#hearthGlow)" opacity=".65"/>
        <circle class="lantern" cx="${f(lx)}" cy="${f(ly)}" r="${f(2 * s)}" fill="url(#hearthCore)"/>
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
    const ro = rng((c.seed ?? 7) + 999);
    const rw = rng((c.seed ?? 7) + 555);
    const moonY = c.moon?.y ?? 170;
    const opticDefs = !o
        ? ""
        : `
        <radialGradient id="moonGlow"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".5"/><stop offset=".06" stop-color="var(--moonlight)" stop-opacity=".3"/><stop offset=".14" stop-color="var(--moonlight)" stop-opacity=".15"/><stop offset=".3" stop-color="var(--moonlight)" stop-opacity=".06"/><stop offset=".6" stop-color="var(--moonlight)" stop-opacity=".02"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <radialGradient id="wrap"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".36"/><stop offset=".45" stop-color="var(--moonlight)" stop-opacity=".09"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <linearGradient id="shaft" gradientUnits="userSpaceOnUse" x1="0" y1="${moonY}" x2="0" y2="${H - 115}"><stop offset="0" stop-color="var(--moonlight)" stop-opacity="0"/><stop offset=".3" stop-color="var(--moonlight)" stop-opacity=".1"/><stop offset=".65" stop-color="var(--moonlight)" stop-opacity=".16"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity=".22"/></linearGradient>
        <radialGradient id="hearthSoft"><stop offset="0" stop-color="var(--hearth)" stop-opacity=".32"/><stop offset=".3" stop-color="var(--hearth)" stop-opacity=".14"/><stop offset=".65" stop-color="var(--hearth)" stop-opacity=".04"/><stop offset="1" stop-color="var(--hearth)" stop-opacity="0"/></radialGradient>
        <linearGradient id="spill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hearth)" stop-opacity=".7"/><stop offset="1" stop-color="var(--hearth)" stop-opacity="0"/></linearGradient>
        <linearGradient id="waterF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--sky-low), var(--moonlight) 22%)"/><stop offset=".45" stop-color="var(--sky-mid)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--mid), var(--near) 45%)"/></linearGradient>
        ${["L", "R"].map((s) => `<linearGradient id="cyl${s}" x1="${s === "L" ? 0 : 1}" x2="${s === "L" ? 1 : 0}"><stop offset="0" style="stop-color:color-mix(in oklab, var(--bark), var(--near) 60%)"/><stop offset=".3" style="stop-color:color-mix(in oklab, var(--bark), var(--near) 22%)"/><stop offset=".55" stop-color="var(--bark)"/><stop offset=".72" style="stop-color:color-mix(in oklab, var(--bark), var(--near) 30%)"/><stop offset=".86" style="stop-color:color-mix(in oklab, var(--bark), var(--bark-rim) 22%)"/><stop offset=".95" style="stop-color:color-mix(in oklab, var(--bark), var(--bark-rim) 52%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--bark), var(--near) 30%)"/></linearGradient>`).join("")}
        <filter id="feather" x="-30%" y="-5%" width="160%" height="110%"><feGaussianBlur stdDeviation="10"/></filter>
        <filter id="ripple" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".015 .14" numOctaves="2" seed="3" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    const defs =
        opticDefs +
        `
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky-top)"/><stop offset=".55" stop-color="var(--sky-mid)"/><stop offset="1" stop-color="var(--sky-low)"/></linearGradient>
        <radialGradient id="moonHalo"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".35"/><stop offset=".35" stop-color="var(--moonlight)" stop-opacity=".1"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <radialGradient id="hearthGlow"><stop offset="0" stop-color="var(--hearth-core)" stop-opacity=".55"/><stop offset=".38" stop-color="var(--hearth)" stop-opacity=".18"/><stop offset="1" stop-color="var(--hearth)" stop-opacity="0"/></radialGradient>
        <radialGradient id="hearthCore" cx=".48" cy=".46" r=".65"><stop offset="0" stop-color="var(--hearth-core)"/><stop offset=".62" stop-color="var(--hearth)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--hearth), var(--bark) 22%)"/></radialGradient>
        <radialGradient id="moonDisc" cx=".44" cy=".42" r=".62"><stop offset="0" stop-color="var(--moon)"/><stop offset=".76" stop-color="var(--moon)"/><stop offset=".94" style="stop-color:color-mix(in oklab, var(--moon), var(--moonlight) 35%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--moon), var(--sky-mid) 25%)" stop-opacity=".86"/></radialGradient>
        <radialGradient id="shadowSoft"><stop offset="0" stop-color="var(--shadow-scene)" stop-opacity=".46"/><stop offset=".58" stop-color="var(--shadow-scene)" stop-opacity=".22"/><stop offset="1" stop-color="var(--shadow-scene)" stop-opacity="0"/></radialGradient>
        <radialGradient id="contactAO"><stop offset="0" stop-color="var(--shadow-scene)" stop-opacity=".68"/><stop offset=".6" stop-color="var(--shadow-scene)" stop-opacity=".24"/><stop offset="1" stop-color="var(--shadow-scene)" stop-opacity="0"/></radialGradient>
        <radialGradient id="smokeGrad"><stop offset="0" stop-color="var(--fog)" stop-opacity=".52"/><stop offset=".52" stop-color="var(--fog)" stop-opacity=".22"/><stop offset="1" stop-color="var(--fog)" stop-opacity="0"/></radialGradient>
        <radialGradient id="dappleSpot"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".42"/><stop offset=".55" stop-color="var(--moonlight)" stop-opacity=".16"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <radialGradient id="glade" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".22"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <linearGradient id="haze" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--fog)" stop-opacity=".22"/><stop offset=".5" stop-color="var(--fog)" stop-opacity="0"/></linearGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".14"/><stop offset=".55" stop-color="var(--moonlight)" stop-opacity=".05"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity=".12"/></linearGradient>
        <linearGradient id="pathFade" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--path)"/><stop offset="1" stop-color="var(--path)" stop-opacity=".15"/></linearGradient>
        ${["L", "R"].map((s) => `<linearGradient id="bark${s}" x1="${s === "L" ? 0 : 1}" x2="${s === "L" ? 1 : 0}"><stop offset="0" stop-color="var(--bark)"/><stop offset=".75" stop-color="var(--bark)"/><stop offset=".96" style="stop-color:color-mix(in oklab, var(--bark), var(--bark-rim) 45%)"/><stop offset="1" stop-color="var(--bark)"/></linearGradient>`).join("\n        ")}
        <linearGradient id="pineFar" x1="${lit > 0 ? 0 : 1}" x2="${lit > 0 ? 1 : 0}"><stop offset=".5" stop-color="var(--far)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--far), var(--fog) 22%)"/></linearGradient>
        <linearGradient id="pineMid" x1="${lit > 0 ? 0 : 1}" x2="${lit > 0 ? 1 : 0}"><stop offset=".5" stop-color="var(--mid)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--mid), var(--leaf-lit) 45%)"/></linearGradient>
        <linearGradient id="blade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--grass-lit)"/><stop offset=".55" stop-color="var(--moss)"/><stop offset="1" stop-color="var(--floor)"/></linearGradient>
        <radialGradient id="drift" cy=".42"><stop offset="0" stop-color="var(--snow)" stop-opacity=".14"/><stop offset=".6" stop-color="var(--snow)" stop-opacity=".05"/><stop offset="1" stop-color="var(--snow)" stop-opacity="0"/></radialGradient>
        <linearGradient id="snowFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--snow), var(--moonlight) 30%)"/><stop offset=".65" stop-color="var(--snow)" stop-opacity=".5"/><stop offset="1" stop-color="var(--snow)" stop-opacity=".15"/></linearGradient>
        <linearGradient id="snowRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--snow), var(--moonlight) 25%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--snow), var(--sky-mid) 45%)"/></linearGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--mid), var(--near) 30%)"/><stop offset=".3" style="stop-color:color-mix(in oklab, var(--sky-mid), var(--mid) 35%)"/><stop offset=".7" style="stop-color:color-mix(in oklab, var(--sky-low), var(--moonlight) 18%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--sky-mid), var(--sky-low) 40%)"/></linearGradient>
        <linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in oklab, var(--snow), var(--sky-low) 62%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--sky-low), var(--sky-mid) 35%)"/></linearGradient>
        <radialGradient id="starHalo"><stop offset="0" stop-color="var(--star)" stop-opacity=".35"/><stop offset="1" stop-color="var(--star)" stop-opacity="0"/></radialGradient>
        <radialGradient id="bloomGlow"><stop offset="0" stop-color="var(--bloom)" stop-opacity=".5"/><stop offset="1" stop-color="var(--bloom)" stop-opacity="0"/></radialGradient>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
        <filter id="blur2" x="-50%" y="-300%" width="200%" height="700%"><feGaussianBlur stdDeviation="1.4"/></filter>
        <filter id="blur6" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
        <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--floor-far)" stop-opacity="0"/><stop offset=".028" stop-color="var(--floor-far)" stop-opacity="1"/><stop offset=".36" stop-color="var(--floor)"/><stop offset="1" stop-color="var(--near)"/></linearGradient>
        <radialGradient id="rock" cx="${lit > 0 ? ".65" : ".35"}" cy=".26" r=".78"><stop offset="0" stop-color="var(--bark-rim)" stop-opacity=".24"/><stop offset=".5" stop-color="var(--floor)"/><stop offset="1" stop-color="var(--near)"/></radialGradient>`;

    const moon = c.moon ?? { x: 1180, y: 170 };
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
         <g class="moon"><circle cx="${mx0}" cy="${my0}" r="${o ? 580 : 210}" fill="url(#${o ? "moonGlow" : "moonHalo"})"/><circle cx="${mx0}" cy="${my0}" r="62" fill="url(#moonHalo)" opacity=".75"/><circle cx="${mx0}" cy="${my0}" r="34" fill="url(#moonDisc)"/>${moonMaria}</g>
         <ellipse class="dawn-sun" cx="${mx0}" cy="${HORIZON - 20}" rx="520" ry="200" fill="url(#moonHalo)"/>
         ${o ? `<g class="dawn-cleft"><ellipse cx="${mx0}" cy="${HORIZON - 100}" rx="780" ry="340" fill="url(#wrap)"/><ellipse cx="${mx0}" cy="${HORIZON - 100}" rx="440" ry="190" fill="url(#moonGlow)"/><ellipse cx="${mx0}" cy="${HORIZON - 96}" rx="150" ry="36" fill="var(--moon)" filter="url(#soft)"/></g>` : ""}`,
        defs + moonClip,
    );
    const starsL = pane("stars", 0.07, nearStars);

    const farTree = (r: () => number) => (x: number) =>
        pine(x, HORIZON - 30 + r() * 30, 28 + r() * 30, 12 + r() * 8, r, 0.16, lit);
    const farPines =
        scan(-20, W + 20, () => 9 + rand() * 12, farTree(rand)) + scan(-WEST, -20, () => 9 + rw() * 12, farTree(rw));
    const ridgeL = pane(
        "ridge",
        0.08,
        `${o ? `<ellipse class="wrap" cx="${moon.x}" cy="${HORIZON - 110}" rx="520" ry="210" fill="url(#wrap)"/>` : ""}<path d="${ridge(rand, rw, HORIZON - 120, 70, 40)}" fill="var(--ridge)" opacity=".75"/><g fill="url(#pineFar)">${farPines}</g>
         <rect x="${-WEST}" y="${HORIZON - 160}" width="${W + WEST}" height="220" fill="url(#haze)"/>`,
    );

    const home = c.cottage;
    const pineBand =
        (r: () => number, base: number, dy: number, h0: number, dh: number, wr: number, snow: number, gap = 0) =>
        (x: number) => {
            if (gap && home && Math.abs(x - home.x) < gap * (home.s ?? 1)) return "";
            const h = h0 + r() * dh;
            return pine(x, HORIZON + base + r() * dy, h, h * (wr + r() * 0.1), r, snow, lit);
        };
    const brushAt =
        (r: () => number, gap = 0) =>
        (x: number) =>
            gap && home && Math.abs(x - home.x) < gap * (home.s ?? 1)
                ? ""
                : `<ellipse cx="${f(x)}" cy="${f(HORIZON + 70 + r() * 8)}" rx="${f(16 + r() * 22)}" ry="${f(7 + r() * 9)}"/>`;
    const backPines =
        scan(-40, W + 40, () => 22 + rand() * 30, pineBand(rand, 40, 20, 90, 110, 0.32, 0.24)) +
        scan(-WEST, -50, () => 22 + rw() * 30, pineBand(rw, 40, 20, 90, 110, 0.32, 0.24));
    const midPines =
        scan(-40, W + 40, () => 40 + rand() * 60, pineBand(rand, 78, 30, 170, 190, 0.3, 0.42, 80)) +
        scan(-WEST, -80, () => 40 + rw() * 60, pineBand(rw, 78, 30, 170, 190, 0.3, 0.42));
    const brush =
        scan(-20, W + 20, () => 14 + rand() * 18, brushAt(rand, 40)) +
        scan(-WEST, -40, () => 14 + rw() * 18, brushAt(rw));
    // The floor's own edge, the west's included, and the ground the midwood stands on just below it.
    const edge = `M${-WEST} ${HORIZON + 68} C${-800} ${HORIZON + 78} ${-400} ${HORIZON + 64} 0 ${HORIZON + 70} C400 ${HORIZON + 50} 1200 ${HORIZON + 90} ${W} ${HORIZON + 60}`;
    const ground = `<path d="${edge} V${HORIZON + 180} H${-WEST}Z" transform="translate(0 4)" fill="var(--floor-far)"/>`;
    const foot = H - 115;
    const beams = (c.beams ?? [0.42, 0.55]).map((bx, i) => {
        const x = bx * W;
        const fx = x - lit * 200;
        const shaft = (dx: number, half: number, op: number) =>
            `<polygon points="${f(moon.x - half * 0.1)},${moon.y} ${f(moon.x + half * 0.1)},${moon.y} ${f(fx + dx + half)},${foot} ${f(fx + dx - half)},${foot}" opacity="${op}"/>`;
        const body = o
            ? `<g class="beam" style="--delay:-${i * 4}s" fill="url(#shaft)" filter="url(#feather)">${shaft(-120, 44, 0.55)}${shaft(0, 100, 1)}${shaft(100, 30, 0.7)}</g>`
            : `<polygon class="beam" style="--delay:-${i * 4}s" points="${f(x - 35)},0 ${f(x + 35)},0 ${f(fx + 90)},${foot} ${f(fx - 90)},${foot}" fill="url(#beam)"/>`;
        return `${body}<ellipse cx="${f(fx)}" cy="${foot}" rx="320" ry="80" fill="url(#glade)"/>`;
    });
    const wrapMid = o
        ? `<ellipse class="wrap" cx="${moon.x}" cy="${HORIZON}" rx="440" ry="180" fill="url(#wrap)"/>`
        : "";
    const hearthWrap =
        o && home
            ? `<ellipse class="hearth-wrap" cx="${f(home.x + 20 * (home.s ?? 1))}" cy="${HORIZON + 20}" rx="${f(170 * (home.s ?? 1))}" ry="${f(100 * (home.s ?? 1))}" fill="url(#hearthSoft)"/>`
            : "";
    const smokeSpecs: [dur: number, delay: number, drift: number, rx: number, ry: number][] = [
        [11, 0, 14, 11, 8],
        [13, 3.7, -9, 13, 9.5],
        [17, 7.9, 18, 12, 8.5],
        [19, 12.1, 8, 14, 10],
    ];
    const puffs = home
        ? smokeSpecs
              .map(([dur, delay, drift, rx, ry]) => {
                  const s = home.s ?? 1;
                  const [cx, cy] = [home.x + 25 * s, HORIZON + 46 - 58 * s];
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
        `<g fill="url(#pineFar)" opacity=".9">${backPines}</g><rect x="${-WEST}" y="${HORIZON - 40}" width="${W + WEST}" height="180" fill="url(#haze)"/>${wrapMid}${ground}<g fill="url(#pineMid)">${midPines}</g><g fill="var(--mid)">${brush}</g>${hearthWrap}${home ? cottage(home, o, lit) : ""}<rect x="${-WEST}" y="${HORIZON - 60}" width="${W + WEST}" height="200" fill="url(#haze)"/>`,
        "",
        puffs,
    );

    const p = c.path ?? { to: 0.5, from: 0.5 };
    const [tx, fx] = [p.to * W, p.from * W];
    const pathAt = (y: number): [number, number, number] => {
        const t = Math.max(0, (y - HORIZON - 72) / (H - HORIZON - 72));
        return [tx + (fx - tx) * t ** 1.4, 6 + 254 * t ** 1.5, t];
    };
    const offPath = (x: number, y: number, pad: number): boolean => {
        const [cx, hw] = pathAt(y);
        return Math.abs(x - cx) > hw + pad;
    };
    const tuft = (x: number, y: number, s: number, r = rand): string => {
        let g = "";
        const n = 5 + Math.floor(r() * 4);
        for (let i = 0; i < n; i++) {
            const bx = x + (i - n / 2) * 2.6 * s;
            const len = (12 + r() * 22) * s;
            const lean = (i - n / 2) * 3.2 * s + (r() - 0.5) * 8 * s;
            const bw = 1.1 * s;
            g += `<path d="M${f(bx - bw)} ${f(y)}Q${f(bx + lean * 0.2)} ${f(y - len * 0.6)} ${f(bx + lean)} ${f(y - len)}Q${f(bx + lean * 0.3 + bw)} ${f(y - len * 0.5)} ${f(bx + bw)} ${f(y)}Z"/>`;
        }
        return g;
    };
    const bloom = (x: number, y: number, s: number): string => {
        const r = 3.2 * s;
        const petals = [0, 72, 144, 216, 288]
            .map(
                (a) =>
                    `<ellipse cx="${f(x)}" cy="${f(y - 18 * s - r)}" rx="${f(r * 0.55)}" ry="${f(r)}" transform="rotate(${a} ${f(x)} ${f(y - 18 * s)})"/>`,
            )
            .join("");
        const glow = o
            ? `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 8)}" ry="${f(r * 2)}" fill="url(#bloomGlow)" opacity=".7"/><circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 9)}" fill="url(#bloomGlow)" opacity=".25"/><circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 2.6)}" fill="url(#bloomGlow)"/>`
            : `<circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 6)}" fill="url(#bloomGlow)"/>`;
        const core = o
            ? `<circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 0.5)}" style="fill:color-mix(in oklab, var(--bloom), white 70%)"/>`
            : `<circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 0.45)}" fill="var(--hearth)"/>`;
        return `<g class="bloom" style="--delay:-${f(rand() * 9)}s">${glow}<path d="M${f(x)} ${f(y)}q${f(2 * s)} ${f(-9 * s)} 0 ${f(-18 * s)}" stroke="var(--moss)" stroke-width="${f(1.2 * s)}" fill="none"/><g fill="var(--bloom)">${petals}</g>${core}</g>`;
    };
    const pd = c.pond;
    const inPond = (px: number, py: number, pad = 0): boolean =>
        Boolean(pd && ((px - pd.x) / (pd.rx + pad)) ** 2 + ((py - pd.y) / (pd.rx * 0.2 + pad * 0.4)) ** 2 < 1);
    const stone = (x: number, y: number, r: number): string =>
        `<ellipse cx="${f(x - lit * r * 0.48)}" cy="${f(y + r * 0.48)}" rx="${f(r * 1.65)}" ry="${f(r * 0.36)}" fill="url(#shadowSoft)"/>` +
        `<ellipse cx="${f(x)}" cy="${f(y + r * 0.45)}" rx="${f(r * 1.05)}" ry="${f(r * 0.24)}" fill="url(#contactAO)"/>` +
        `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.3)}" ry="${f(r * 0.8)}" fill="url(#rock)"/>` +
        `<ellipse cx="${f(x + lit * r * 0.24)}" cy="${f(y - r * 0.52)}" rx="${f(r * 0.88)}" ry="${f(r * 0.28)}" fill="url(#snowFace)" opacity=".75"/>`;
    let grass = "";
    let blooms = "";
    for (let i = 0; i < 90; i++) {
        const y = HORIZON + 110 + rand() ** 0.7 * (H - HORIZON - 100);
        const [cx, hw, t] = pathAt(y);
        const s = 0.45 + t * 1.25;
        const x = i % 3 ? cx + (rand() < 0.5 ? -1 : 1) * (hw + (8 + rand() * 70) * s) : rand() * W;
        if (!offPath(x, y, 6 * s) || inPond(x, y, 10)) continue;
        grass += tuft(x, y, s);
        if (i % 6 === 1 && t > 0.25) blooms += bloom(x, y, s);
    }
    let stones = "";
    for (let i = 0; i < 6; i++) {
        const x = rand() * W;
        const y = HORIZON + 150 + rand() * 220;
        const r = 6 + (y - HORIZON) * 0.05 * (0.5 + rand());
        if (offPath(x, y, r * 2) && !inPond(x, y, r * 2)) stones += stone(x, y, r);
    }
    // Sculpted layered snowdrifts with soft tapered moonlit ridge crescents instead of flat blurred ovals.
    const snowDrift = (dx: number, dy: number, rx: number): string => {
        const ry = rx * 0.14;
        const crest = dx + lit * rx * 0.18;
        return (
            `<path d="M${f(dx - rx)} ${f(dy + ry * 0.2)}Q${f(crest)} ${f(dy - ry * 1.15)} ${f(dx + rx)} ${f(dy + ry * 0.15)}Q${f(dx)} ${f(dy + ry * 0.95)} ${f(dx - rx)} ${f(dy + ry * 0.2)}Z" fill="url(#drift)"/>` +
            `<path class="frost" d="M${f(dx - rx * 0.42)} ${f(dy - ry * 0.25)}Q${f(crest)} ${f(dy - ry * 0.96)} ${f(dx + rx * 0.62)} ${f(dy - ry * 0.1)}Q${f(crest)} ${f(dy - ry * 0.56)} ${f(dx - rx * 0.42)} ${f(dy - ry * 0.25)}Z" fill="url(#snowFace)" opacity=".15"/>`
        );
    };
    let drifts = "";
    for (let i = 0; i < 16; i++) {
        const y = HORIZON + 90 + rand() * (H - HORIZON - 90);
        const x = rand() * W;
        const rx = 60 + (y - HORIZON) * 0.6 * (0.6 + rand() * 0.6);
        if (offPath(x, y, rx * 0.3) && !inPond(x, y, 40)) drifts += snowDrift(x, y, rx);
    }
    const saps: [number, number, number, string][] = (c.saplings ?? []).map(([x, y, h]) => [
        x,
        y,
        h,
        pine(x, y, h, h * 0.56, rand, 0.45, lit),
    ]);
    const saplings = saps
        .map(
            ([x, y, h, tree]) =>
                `<ellipse cx="${f(x - lit * h * 0.26)}" cy="${f(y)}" rx="${f(h * 0.36)}" ry="${f(h * 0.055)}" fill="url(#shadowSoft)"/>` +
                `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(h * 0.22)}" ry="${f(h * 0.04)}" fill="url(#contactAO)"/>` +
                `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(h * 0.4)}" ry="${f(h * 0.08)}" fill="url(#drift)"/>${tree}`,
        )
        .join("");
    let pond = "";
    let pondDefs = "";
    let shimmer = "";
    if (pd) {
        const { x, y, rx } = pd;
        const ry = rx * 0.2;
        const halfH = (px: number) => ry * Math.sqrt(Math.max(0, 1 - ((px - x) / rx) ** 2));
        const halfW = (py: number) => rx * Math.sqrt(Math.max(0, 1 - ((py - y) / ry) ** 2));
        const pts: [number, number][] = Array.from({ length: 20 }, (_, k) => {
            const a = (k / 20) * Math.PI * 2;
            const j = 1 + (rand() - 0.5) * 0.1;
            return [x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j];
        });
        const mid = (a: [number, number], b: [number, number]) => `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
        const blob = `M${mid(pts[19], pts[0])}${pts.map((pt, k) => `Q${f(pt[0])} ${f(pt[1])} ${mid(pt, pts[(k + 1) % 20])}`).join("")}Z`;
        pondDefs = `<clipPath id="pondClip"><path d="${blob}"/></clipPath>`;
        const mirror = (by: number, body: string) => `<g transform="matrix(1 0 0 -0.8 0 ${f(by * 1.8)})">${body}</g>`;
        let refl = scan(
            x - rx,
            x + rx,
            () => 12 + rand() * 16,
            (px) => {
                const by = y - halfH(px);
                const h = 16 + rand() * 34;
                return mirror(by, pine(px, by, h, h * 0.4, rand));
            },
        );
        for (const [sx, sy, , tree] of saps) if (Math.abs(sx - x) < rx && sy < y) refl += mirror(sy, tree);
        const side = moon.x < x ? 1 : -1;
        const ix = x + side * rx * 0.3;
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
        pond = `<path d="${blob}" transform="translate(${x} ${y}) scale(1.12 1.4) translate(${-x} ${-y})" fill="url(#drift)" filter="url(#blur6)"/>
            ${o ? `<path d="${blob}" transform="translate(${x} ${y}) scale(1.05 1.22) translate(${-x} ${-y})" style="fill:color-mix(in oklab, var(--floor), var(--near) 60%)" opacity=".6" filter="url(#blur6)"/>` : ""}
            <path d="${blob}" fill="url(#${o ? "waterF" : "water"})"/>
            <g clip-path="url(#pondClip)">
                <g style="fill:color-mix(in oklab, var(--mid), var(--sky-mid) 20%)" opacity=".55" filter="url(#blur2)"><g ${o ? 'filter="url(#ripple)"' : ""}>${refl}</g></g>
                ${o ? `<path d="${blob}" transform="translate(0 ${f(ry * 0.3)})" fill="none" stroke="var(--near)" stroke-width="10" opacity=".45" filter="url(#blur6)"/>` : ""}
                <ellipse cx="${f(mx)}" cy="${f(y)}" rx="${f(rx * 0.3)}" ry="${f(ry * 1.2)}" fill="url(#moonHalo)" filter="url(#blur6)"/>
                <ellipse cx="${f(mx)}" cy="${f(y)}" rx="${f(rx * 0.05)}" ry="${f(ry * 0.85)}" fill="var(--moon)" opacity=".16" filter="url(#blur6)"/>
                <g fill="var(--snow)" opacity=".45">${flecks}</g>
                <g class="ice">
                <path d="${ice}" fill="url(#ice)" opacity=".45" filter="url(#blur6)"/>
                <path d="${ice}" fill="url(#ice)" opacity=".62"/>
                <path d="${ice}" fill="url(#snowFace)" opacity=".18"/>
                <ellipse cx="${x}" cy="${f(y + ry * 1.05)}" rx="${f(rx * 1.1)}" ry="${f(ry * 0.32)}" fill="url(#ice)" opacity=".55" filter="url(#blur2)"/>
                <path d="${floes}" fill="url(#ice)" opacity=".6"/>
                </g>
                <path d="${edge}" fill="none" stroke="var(--moonlight)" stroke-width=".9" opacity=".28" filter="url(#blur2)"/>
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
            if (a !== 0.35) blooms += bloom(bx + 14, by + 4, 1.1);
        }
        for (const a of [1.08, 1.9, 0.5])
            stones += stone(
                x + Math.cos(Math.PI * a) * rx * 0.98,
                y + Math.sin(Math.PI * a) * ry * 1.05,
                6 + rand() * 5,
            );
        for (const a of [1.2, 1.5, 1.75])
            grass += tuft(x + Math.cos(Math.PI * a) * rx * 0.95, y + Math.sin(Math.PI * a) * ry * 1.1, 0.55);
        if (o)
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
        grass += tuft(-WEST + rw() * (WEST - 40 * s), y, s, rw);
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
        seam = `<g fill="var(--fog)" opacity=".14" filter="url(#soft)">${Array.from({ length: 6 }, () => `<ellipse cx="${f(ro() * W)}" cy="${f(HORIZON + 66 + ro() * 30)}" rx="${f(180 + ro() * 220)}" ry="${f(10 + ro() * 8)}"/>`).join("")}</g>`;
        const shadow = (sx: number, sy: number, len: number, wd: number) =>
            `<polygon points="${f(sx - wd)},${f(sy)} ${f(sx + wd)},${f(sy)} ${f(sx - lit * len + wd * 2.2)},${f(sy + len * 0.32)} ${f(sx - lit * len - wd * 2.2)},${f(sy + len * 0.32)}"/>`;
        for (let k = 0; k < 14; k++) {
            const sx = ro() * W;
            if (!home || Math.abs(sx - home.x) >= 70 * (home.s ?? 1))
                cast += shadow(sx, HORIZON + 92 + ro() * 14, 160 + ro() * 160, 8 + ro() * 8);
        }
        if (home) cast += shadow(home.x, HORIZON + 48, 120 * (home.s ?? 1), 22 * (home.s ?? 1));
        dapple = `<g class="dapple" fill="url(#dappleSpot)">${Array.from({ length: 28 }, () => {
            const dy = HORIZON + 120 + ro() ** 0.8 * (H - HORIZON - 120);
            const dx = ro() * W;
            const r = 6 + (dy - HORIZON) * 0.045 * (0.5 + ro());
            return inPond(dx, dy, 10)
                ? ""
                : `<ellipse cx="${f(dx)}" cy="${f(dy)}" rx="${f(r * 2.1)}" ry="${f(r * 0.55)}" opacity="${f(0.3 + ro() * 0.35)}"/>`;
        }).join("")}</g>`;
        cast = `<g class="cast" fill="var(--shadow-scene)" filter="url(#blur6)">${cast}</g>`;
    }
    const pathLeft = `M${f(fx - 260)} ${H} C${f(fx - 120)} ${H - 150} ${f(tx - 40)} ${HORIZON + 130} ${f(tx - 6)} ${HORIZON + 72}`;
    const pathRight = `M${f(tx + 6)} ${HORIZON + 72} C${f(tx + 50)} ${HORIZON + 130} ${f(fx + 140)} ${H - 150} ${f(fx + 260)} ${H}`;
    const floorL = pane(
        "floor",
        0.35,
        `<path d="${edge} V${H} H${-WEST}Z" fill="url(#floorGrad)"/>
         ${seam}<path d="${pathLeft} L${f(tx + 6)} ${HORIZON + 72} C${f(tx + 50)} ${HORIZON + 130} ${f(fx + 140)} ${H - 150} ${f(fx + 260)} ${H}Z" fill="url(#pathFade)" opacity=".9"/>
         <path d="${pathLeft}" fill="none" stroke="var(--snow)" stroke-width="1" opacity=".08"/><path d="${pathRight}" fill="none" stroke="var(--snow)" stroke-width="1" opacity=".06"/>
         ${cast}${dapple}${beams.join("")}<g>${drifts}</g>${pond}${stones}<g fill="url(#pineMid)">${saplings}</g><g fill="url(#blade)">${grass}</g>`,
        pondDefs,
    );
    const glowL = pane(
        "floor glow",
        0.35,
        `${home ? `<ellipse class="hearth-glow" cx="${f(home.x + (o ? 40 * (home.s ?? 1) : 0))}" cy="${HORIZON + 110}" rx="${f(150 * (home.s ?? 1))}" ry="${f(40 * (home.s ?? 1))}" fill="url(#hearthGlow)"/>` : ""}${o && home ? hearthSpill(home) : ""}${shimmer}${blooms}`,
    );

    const nearL =
        (c.trunks ?? [])
            .map((t, i) => {
                const { body, leaves } = trunk(t, rand, i, lit, o);
                return pane(`near trunk-${t.side ?? "l"}`, 0.6, body, "", leaves);
            })
            .join("") +
        pane(
            "near canopy",
            0.6,
            "",
            "",
            (c.canopy ?? []).map(([cx, cy, r], ci) => leafSway(cx, cy - r, cx, cy, r, rand, lit, o, 4 + ci)).join(""),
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
    const snowMid = o ? particles("snowfall mid", 0.38, 12, 700, [0.8, 1.3], 0.6, 0.4) : "";
    const snowNear = o ? particles("snowfall near", 0.8, 2, 800, [2, 2.8], 1.4, 0.3) : "";

    return `<div class="wood${o ? " optics" : ""}" aria-hidden="true">${sky}${starsL}${ridgeL}<div class="fog fog-far" style="--d:0.12"></div>${midL}${motesFar}<div class="fog fog-mid" style="--d:0.28"></div>${floorL}${glowL}${motesMid}${snowMid}${nearL}${motesNear}${snowNear}<div class="fog fog-near" style="--d:0.62"></div><div class="vignette"></div><svg class="grain"><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0"/></filter><rect width="100%" height="100%" filter="url(#grain)"/></svg></div>`;
}
