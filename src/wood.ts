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

function pine(x: number, base: number, h: number, w: number, rand: () => number, snow = 0, lit = 1): string {
    const n = 4 + Math.floor(rand() * 2);
    let d = "";
    let sd = "";
    let sh = "";
    for (let k = 0; k < n; k++) {
        const top = base - h + h * (k / n) * 0.74;
        const bot = base - h + h * ((k + 1) / n) * 0.9;
        const hw = (w / 2) * (0.36 + (0.64 * (k + 1)) / n) * (0.92 + rand() * 0.16);
        const sag = (bot - top) * 0.16;
        const curl = (bot - top) * 0.1;
        const dh = bot - top;
        sd += `M${f(x)} ${f(top)}Q${f(x + lit * hw * 0.42)} ${f(top + dh * 0.58)} ${f(x + lit * hw * 0.9)} ${f(bot - curl * 1.4)}Q${f(x + lit * hw * 0.55)} ${f(top + dh * 0.72)} ${f(x + lit * hw * 0.06)} ${f(top + dh * 0.2)}Z`;
        sh += `M${f(x)} ${f(top)}Q${f(x - lit * hw * 0.3)} ${f(top + dh * 0.4)} ${f(x - lit * hw * 0.55)} ${f(top + dh * 0.6)}Q${f(x - lit * hw * 0.2)} ${f(top + dh * 0.42)} ${f(x)} ${f(top + dh * 0.24)}Z`;
        d += `M${f(x)} ${f(top)}Q${f(x - hw * 0.4)} ${f(top + (bot - top) * 0.6)} ${f(x - hw)} ${f(bot - curl)}C${f(x - hw * 0.45)} ${f(bot + sag)} ${f(x + hw * 0.45)} ${f(bot + sag)} ${f(x + hw)} ${f(bot - curl)}Q${f(x + hw * 0.4)} ${f(top + (bot - top) * 0.6)} ${f(x)} ${f(top)}Z`;
    }
    const tw = Math.max(1.5, w * 0.06);
    const tree = `<path d="${d}M${f(x - tw)} ${f(base - h * 0.08)}h${f(tw * 2)}v${f(h * 0.08 + 4)}h${f(-tw * 2)}Z"/>`;
    if (!snow) return tree;
    return (
        tree +
        `<path d="${sd}" fill="url(#snowFace)" opacity="${snow}"/>` +
        (snow > 0.3 ? `<path d="${sh}" fill="url(#snowFace)" opacity="${f(snow * 0.35)}"/>` : "")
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

function boughs(cx: number, cy: number, r: number, rand: () => number, lit: number): string {
    let rim = "";
    let body = "";
    let core = "";
    let frost = "";
    const n = 5 + Math.floor(rand() * 3);
    for (let c = 0; c < n; c++) {
        const a = rand() * Math.PI * 2;
        const d = c ? r * (0.32 + rand() * 0.45) : 0;
        const ccx = cx + Math.cos(a) * d;
        const ccy = cy + Math.sin(a) * d * 0.6;
        const cr = r * (0.3 + rand() * 0.2);
        for (let j = 0; j < 6; j++) {
            const b = rand() * Math.PI * 2;
            const ex = ccx + Math.cos(b) * cr * 0.6 * rand();
            const ey = ccy + Math.sin(b) * cr * 0.4 * rand();
            const rx = cr * (0.45 + rand() * 0.3);
            const ry = rx * (0.66 + rand() * 0.18);
            if ((ex - cx) * lit > -r * 0.15 && ey < cy + r * 0.15)
                rim += `<ellipse cx="${f(ex + lit * rx * 0.14)}" cy="${f(ey - ry * 0.16)}" rx="${f(rx)}" ry="${f(ry)}"/>`;
            body += `<ellipse cx="${f(ex)}" cy="${f(ey)}" rx="${f(rx)}" ry="${f(ry)}"/>`;
            if (ey < ccy && (ex - ccx) * lit > -cr * 0.2)
                frost += `<ellipse cx="${f(ex + lit * rx * 0.14)}" cy="${f(ey - ry * 0.78)}" rx="${f(rx * 0.5)}" ry="${f(ry * 0.14)}"/>`;
            core += `<ellipse cx="${f(ex - lit * rx * 0.18)}" cy="${f(ey + ry * 0.24)}" rx="${f(rx * 0.72)}" ry="${f(ry * 0.6)}"/>`;
        }
    }
    return `<g fill="var(--leaf-lit)" opacity=".5">${rim}</g><g fill="var(--leaf)">${body}</g><g style="fill:color-mix(in oklab, var(--leaf), var(--near) 55%)" opacity=".7">${core}</g><g class="frost" fill="var(--snow)" opacity=".42" filter="url(#blur2)">${frost}</g>`;
}

// One outline for the frame and the west, so they never overlap; the frame's points draw first and keep their seed.
function ridge(rand: () => number, rw: () => number, y: number, amp: number, step: number): string {
    const at = (r: () => number, x: number) => ` L${x} ${f(y - r() * amp - Math.sin(x / 310) * amp * 0.6)}`;
    let d = "";
    for (let x = 0; x <= W + step; x += step) d += at(rand, x);
    let west = "";
    for (let x = -WEST; x < 0; x += step) west += at(rw, x);
    return `M${-WEST} ${H}${west}${d} L${W} ${H}Z`;
}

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
        out += `<path d="M${f(gx)} ${H} C${f(gx + 6)} ${H * 0.6} ${f(gx - 6 + lean * 40)} ${H * 0.3} ${f(gx + lean * 140)} -60" stroke="rgb(0 0 0 / .18)" stroke-width="${f(1 + rand() * 2)}" fill="none"/>`;
    }
    let leaves = "";
    for (const b of branches) {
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
        leaves += sway(
            ex,
            ey + 40,
            "leaf",
            `--sway:${f(9 + rand() * 4)}s;--delay:-${f(rand() * 8)}s`,
            foliage(ex, ey, b.len * 0.55, rand, lit, o),
        );
    }
    out =
        `<ellipse cx="${f(x + (side === "l" ? 60 : -60))}" cy="${H - 8}" rx="${f(w * 2.2)}" ry="24" fill="rgb(0 0 0 / .4)" filter="url(#soft)"/>` +
        out;
    if (o)
        out += `<ellipse cx="${f(x)}" cy="${H - 4}" rx="${f(w * 1.1)}" ry="18" fill="var(--near)" opacity=".7" filter="url(#blur6)"/>`;
    return { body: out, leaves };
}

function canopy(clumps: [number, number, number][], rand: () => number, lit: number, o: boolean): string {
    return clumps
        .map(([cx, cy, r]) =>
            sway(
                cx,
                cy - r,
                "leaf",
                `--sway:${f(9 + rand() * 4)}s;--delay:-${f(rand() * 8)}s`,
                foliage(cx, cy, r, rand, lit, o),
            ),
        )
        .join("");
}

function cottage({ x, s = 1 }: { x: number; s?: number }): string {
    const y = HORIZON + 46;
    const P = (px: number, py: number) => `${f(x + px * s)} ${f(y + py * s)}`;
    const side = (u: number, v: number) => P(2 + u * 32, -v - u * 5);
    const sideWin = (u0: number, u1: number) =>
        `<path class="window" d="M${side(u0, 7)}L${side(u1, 7)}L${side(u1, 15)}L${side(u0, 15)}Z" fill="var(--hearth)"/><path d="M${side((u0 + u1) / 2, 7)}L${side((u0 + u1) / 2, 15)}M${side(u0, 11)}L${side(u1, 11)}" stroke="var(--bark)" stroke-width="${f(0.9 * s)}"/>`;
    let logs = "";
    for (let v = 4; v < 22; v += 3.6) logs += `M${side(0, v)}L${side(1, v)}`;
    let frontLogs = "";
    for (let v = 4; v < 22; v += 3.6) frontLogs += `M${P(-24, -v)}H${f(x + 2 * s)}`;
    return `<g class="cottage">
        <circle class="hearth-glow" cx="${f(x - 6 * s)}" cy="${f(y - 10 * s)}" r="${f(110 * s)}" fill="url(#hearthGlow)"/>
        <ellipse cx="${f(x + 6 * s)}" cy="${f(y + 1 * s)}" rx="${f(48 * s)}" ry="${f(5 * s)}" fill="rgb(0 0 0 / .35)" filter="url(#blur2)"/>
        <path d="M${P(2, 0)}L${P(34, -5)}L${P(34, -27)}L${P(2, -22)}Z" style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 22%)"/>
        <path d="${logs}" stroke="rgb(0 0 0 / .22)" stroke-width="${f(0.7 * s)}"/>
        <path d="M${P(-24, 0)}H${f(x + 2 * s)}V${f(y - 22 * s)}L${P(-11, -39)}L${P(-24, -22)}Z" fill="var(--bark)"/>
        <path d="${frontLogs}" stroke="rgb(0 0 0 / .25)" stroke-width="${f(0.7 * s)}"/>
        <path d="M${P(2, 0)}V${f(y - 22 * s)}" stroke="var(--bark-rim)" stroke-width="${f(0.8 * s)}" opacity=".35"/>
        <path d="M${P(-25, 0.5)}H${f(x + 2 * s)}L${P(34, -4.5)}L${P(34, -2)}L${P(2, 3)}H${f(x - 25 * s)}Z" fill="var(--far)"/>
        <path d="M${P(-12, -39)}L${P(21, -44)}L${P(37, -26)}L${P(4, -21)}Z" fill="url(#snowRoof)"/>
        <path d="M${P(4, -21)}L${P(37, -26)}L${P(37, -24)}Q${P(30, -21)} ${P(28, -23.5)}Q${P(22, -20)} ${P(18, -22)}Q${P(11, -18)} ${P(8, -20.5)}Q${P(5, -18.5)} ${P(4, -19)}Z" fill="var(--snow)" opacity=".95"/>
        <path d="M${P(-12, -39)}L${P(21, -44)}" stroke="var(--snow)" stroke-width="${f(1.6 * s)}" stroke-linecap="round"/>
        <path d="M${P(-27, -20)}L${P(-11, -40.5)}L${P(4.5, -20.5)}" stroke="var(--snow)" stroke-width="${f(2.4 * s)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M${P(22, -42)}L${P(28, -43)}L${P(28, -54)}L${P(22, -53)}Z" fill="var(--far)"/>
        <path d="M${P(22, -53)}L${P(28, -54)}L${P(30, -53.5)}L${P(24, -52.5)}Z" fill="var(--snow)"/>
        <circle class="window" cx="${f(x - 11 * s)}" cy="${f(y - 29 * s)}" r="${f(2.6 * s)}" fill="var(--hearth)"/>
        <path class="window" d="M${P(-16, 0)}v${f(-12 * s)}a${f(5 * s)} ${f(5 * s)} 0 0 1 ${f(10 * s)} 0v${f(12 * s)}Z" fill="var(--hearth)" opacity=".92"/>
        <rect class="window" x="${f(x - 3 * s)}" y="${f(y - 15 * s)}" width="${f(3.5 * s)}" height="${f(7 * s)}" rx="${f(0.6 * s)}" fill="var(--hearth)" opacity=".85"/>
        ${sideWin(0.18, 0.42)}${sideWin(0.6, 0.84)}
        <path d="M${P(-30, 4)}v${f(-17 * s)}" stroke="var(--bark)" stroke-width="${f(1.4 * s)}"/>
        <circle class="lantern" cx="${f(x - 30 * s)}" cy="${f(y - 13.5 * s)}" r="${f(2.4 * s)}" fill="var(--hearth)"/>
    </g>`;
}

function cottageLit({ x, s = 1 }: { x: number; s?: number }): string {
    const y = HORIZON + 46;
    const P = (px: number, py: number) => `${f(x + px * s)} ${f(y + py * s)}`;
    const side = (u: number, v: number) => P(2 + u * 32, -v - u * 5);
    const quad = (u0: number, u1: number, v0: number, v1: number) =>
        `M${side(u0, v0)}L${side(u1, v0)}L${side(u1, v1)}L${side(u0, v1)}Z`;
    const sideWin = (u0: number, u1: number) => quad(u0, u1, 8, 15);
    const wins = sideWin(0.1, 0.27) + sideWin(0.76, 0.93);
    const door = quad(0.42, 0.58, 0, 13);
    const front = `M${P(-14, -6)}h${f(7 * s)}v${f(-7 * s)}h${f(-7 * s)}Z`;
    let logs = "";
    let ends = "";
    for (let v = 4; v < 22; v += 3.6) {
        logs += `M${side(0, v)}L${side(1, v)}`;
        ends += `<circle cx="${f(x + 2 * s)}" cy="${f(y - v * s)}" r="${f(1.1 * s)}"/>`;
    }
    let frontLogs = "";
    for (let v = 4; v < 22; v += 3.6) frontLogs += `M${P(-24, -v)}H${f(x + 2 * s)}`;
    return `<g class="cottage">
        <ellipse class="hearth-glow" cx="${f(x + 14 * s)}" cy="${f(y - 12 * s)}" rx="${f(200 * s)}" ry="${f(120 * s)}" fill="url(#hearthSoft)"/>
        <ellipse cx="${f(x + 6 * s)}" cy="${f(y + 1 * s)}" rx="${f(50 * s)}" ry="${f(6 * s)}" fill="rgb(0 0 0 / .4)" filter="url(#blur6)"/>
        <path d="M${P(2, 0)}L${P(34, -5)}L${P(34, -27)}L${P(2, -22)}Z" style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 22%)"/>
        <path d="${logs}" stroke="rgb(0 0 0 / .22)" stroke-width="${f(0.7 * s)}"/>
        <path d="M${side(0, 22)}L${side(1, 22)}L${side(1, 17)}L${side(0, 17)}Z" fill="var(--near)" opacity=".4" filter="url(#blur2)"/>
        <path d="M${P(-24, 0)}H${f(x + 2 * s)}V${f(y - 22 * s)}L${P(-11, -39)}L${P(-24, -22)}Z" style="fill:color-mix(in oklab, var(--bark), var(--near) 28%)"/>
        <path d="${frontLogs}" stroke="rgb(0 0 0 / .25)" stroke-width="${f(0.7 * s)}"/>
        <path d="M${P(-24, -22)}L${P(-11, -39)}L${P(2, -22)}L${P(2, -18)}L${P(-11, -34)}L${P(-24, -18)}Z" fill="var(--near)" opacity=".35" filter="url(#blur2)"/>
        <g style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 40%)">${ends}</g>
        <path d="M${P(-25, 0.5)}H${f(x + 2 * s)}L${P(34, -4.5)}L${P(34, -2)}L${P(2, 3)}H${f(x - 25 * s)}Z" fill="var(--far)"/>
        <path d="M${P(-12, -39)}L${P(21, -44)}L${P(37, -26)}L${P(4, -21)}Z" fill="url(#snowRoof)"/>
        <path d="M${P(4, -21)}L${P(37, -26)}L${P(37, -24)}Q${P(30, -21)} ${P(28, -23.5)}Q${P(22, -20)} ${P(18, -22)}Q${P(11, -18)} ${P(8, -20.5)}Q${P(5, -18.5)} ${P(4, -19)}Z" fill="var(--snow)" opacity=".95"/>
        <path d="M${P(-12, -39)}L${P(21, -44)}" stroke="var(--snow)" stroke-width="${f(1.6 * s)}" stroke-linecap="round"/>
        <path d="M${P(-27, -20)}L${P(-11, -40.5)}L${P(4.5, -20.5)}" stroke="var(--snow)" stroke-width="${f(2.4 * s)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M${P(22, -42)}L${P(28, -43)}L${P(28, -54)}L${P(22, -53)}Z" fill="var(--far)"/>
        <path d="M${P(22, -53)}L${P(28, -54)}L${P(30, -53.5)}L${P(24, -52.5)}Z" fill="var(--snow)"/>
        <g class="window" fill="var(--hearth)" opacity=".75" filter="url(#blur6)"><path d="${wins}${door}"/><path d="${front}" opacity=".5"/></g><g class="window" fill="var(--hearth)" opacity=".35" filter="url(#soft)"><path d="${wins}${door}"/></g>
        <path class="window" d="${wins}" fill="var(--hearth)"/>
        <path d="${[0.185, 0.845].map((u) => `M${side(u, 8)}L${side(u, 15)}`).join("")}M${side(0.1, 11.5)}L${side(0.27, 11.5)}M${side(0.76, 11.5)}L${side(0.93, 11.5)}" stroke="var(--bark)" stroke-width="${f(0.9 * s)}"/>
        <path class="window" d="${door}" style="fill:color-mix(in oklab, var(--hearth), white 25%)"/>
        <path d="${quad(0.39, 0.42, 0, 14)}${quad(0.58, 0.61, 0, 14)}${quad(0.39, 0.61, 13, 14.5)}" fill="var(--bark)"/>
        <path d="M${side(0.38, -0.5)}L${side(0.62, -0.5)}L${P(24, 1.5)}L${P(16, 2.5)}Z" style="fill:color-mix(in oklab, var(--far), var(--snow) 30%)"/>
        <path class="window" d="${front}" fill="var(--hearth)" opacity=".7"/><path d="M${P(-10.5, -6)}v${f(-7 * s)}M${P(-14, -9.5)}h${f(7 * s)}" stroke="var(--bark)" stroke-width="${f(0.9 * s)}"/>
        <circle class="window" cx="${f(x - 11 * s)}" cy="${f(y - 29 * s)}" r="${f(2.4 * s)}" fill="var(--hearth)" opacity=".7"/>
        <g fill="var(--snow)" opacity=".55" filter="url(#blur2)"><ellipse cx="${f(x - 14 * s)}" cy="${f(y + 1 * s)}" rx="${f(12 * s)}" ry="${f(1.8 * s)}"/><ellipse cx="${f(x + 8 * s)}" cy="${f(y - 1 * s)}" rx="${f(7 * s)}" ry="${f(1.5 * s)}"/><ellipse cx="${f(x + 30 * s)}" cy="${f(y - 4.5 * s)}" rx="${f(6 * s)}" ry="${f(1.4 * s)}"/></g>
        <path d="M${side(0.68, -1)}v${f(-15 * s)}" stroke="var(--bark)" stroke-width="${f(1.3 * s)}"/>
        <circle class="lantern" cx="${f(x + (2 + 0.68 * 32) * s)}" cy="${f(y - (15.5 + 0.68 * 5) * s)}" r="${f(2.2 * s)}" fill="var(--hearth)"/>
    </g>`;
}

function hearthSpill({ x, s = 1 }: { x: number; s?: number }): string {
    const y = HORIZON + 46;
    const at = (u: number): [number, number] => [x + (2 + u * 32) * s, y - u * 5 * s];
    const fan = (u: number, w: number, len: number) => {
        const [bx, by] = at(u);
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
        <radialGradient id="hearthGlow"><stop offset="0" stop-color="var(--hearth)" stop-opacity=".5"/><stop offset=".4" stop-color="var(--hearth)" stop-opacity=".16"/><stop offset="1" stop-color="var(--hearth)" stop-opacity="0"/></radialGradient>
        <radialGradient id="glade" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".22"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity="0"/></radialGradient>
        <linearGradient id="haze" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--fog)" stop-opacity=".22"/><stop offset=".5" stop-color="var(--fog)" stop-opacity="0"/></linearGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--moonlight)" stop-opacity=".14"/><stop offset=".55" stop-color="var(--moonlight)" stop-opacity=".05"/><stop offset="1" stop-color="var(--moonlight)" stop-opacity=".12"/></linearGradient>
        <linearGradient id="pathFade" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--path)"/><stop offset="1" stop-color="var(--path)" stop-opacity=".15"/></linearGradient>
        <linearGradient id="barkL" x1="0" x2="1"><stop offset="0" stop-color="var(--bark)"/><stop offset=".75" stop-color="var(--bark)"/><stop offset=".96" style="stop-color:color-mix(in oklab, var(--bark), var(--bark-rim) 45%)"/><stop offset="1" stop-color="var(--bark)"/></linearGradient>
        <linearGradient id="barkR" x1="1" x2="0"><stop offset="0" stop-color="var(--bark)"/><stop offset=".75" stop-color="var(--bark)"/><stop offset=".96" style="stop-color:color-mix(in oklab, var(--bark), var(--bark-rim) 45%)"/><stop offset="1" stop-color="var(--bark)"/></linearGradient>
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
        <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--floor-far)"/><stop offset=".35" stop-color="var(--floor)"/><stop offset="1" stop-color="var(--near)"/></linearGradient>
        <radialGradient id="rock" cx=".4" cy=".25" r=".8"><stop offset="0" stop-color="var(--bark-rim)" stop-opacity=".18"/><stop offset=".5" stop-color="var(--floor)"/><stop offset="1" stop-color="var(--near)"/></radialGradient>`;

    const moon = c.moon ?? { x: 1180, y: 170 };
    const band = (x: number) => 70 + x * 0.24;
    const haze = (y: number) => Math.max(0.15, 1 - (y / (HORIZON * 0.85)) ** 2 * 0.75);
    const clear = (x: number, y: number) => y < HORIZON * 0.85 && Math.hypot(x - moon.x, y - moon.y) > 170;
    let stars = `<ellipse cx="800" cy="${band(800)}" rx="1100" ry="70" transform="rotate(13.5 800 ${band(800)})" fill="var(--star)" opacity=".05" filter="url(#soft)"/>`;
    for (let i = 0; i < 240; i++) {
        const x = rand() * W;
        const y = i % 2 ? band(x) + (rand() + rand() + rand() - 1.5) * 60 : rand() ** 1.3 * HORIZON * 0.8;
        if (!clear(x, y)) continue;
        stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.35 + rand() * 0.35)}" fill="var(--star)" opacity="${f((0.3 + rand() * 0.35) * haze(y))}"/>`;
    }
    for (let i = 0; i < 70; i++) {
        const x = rand() * W;
        const y = rand() ** 1.3 * HORIZON * 0.8;
        if (!clear(x, y)) continue;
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
    const sky = pane(
        "sky",
        0.03,
        `<rect x="${-WEST}" width="${W + WEST}" height="${H}" fill="url(#sky)"/>${stars}
         <g class="moon"><circle cx="${moon.x}" cy="${moon.y}" r="${o ? 560 : 210}" fill="url(#${o ? "moonGlow" : "moonHalo"})"/><circle cx="${moon.x}" cy="${moon.y}" r="34" fill="var(--moon)"/>
         <circle cx="${moon.x - 9}" cy="${moon.y - 6}" r="8" fill="var(--moonlight)" opacity=".22"/><circle cx="${moon.x + 10}" cy="${moon.y + 9}" r="5" fill="var(--moonlight)" opacity=".18"/></g>
         <ellipse class="dawn-sun" cx="${moon.x}" cy="${HORIZON - 20}" rx="520" ry="200" fill="url(#moonHalo)"/>
         ${o ? `<g class="dawn-cleft"><ellipse cx="${moon.x}" cy="${HORIZON - 100}" rx="780" ry="340" fill="url(#wrap)"/><ellipse cx="${moon.x}" cy="${HORIZON - 100}" rx="440" ry="190" fill="url(#moonGlow)"/><ellipse cx="${moon.x}" cy="${HORIZON - 96}" rx="150" ry="36" fill="var(--moon)" filter="url(#soft)"/></g>` : ""}`,
        defs,
    );
    const starsL = pane("stars", 0.07, nearStars);

    let farPines = "";
    for (let x = -20; x < W + 20; x += 9 + rand() * 12)
        farPines += pine(x, HORIZON - 30 + rand() * 30, 28 + rand() * 30, 12 + rand() * 8, rand, 0.16, lit);
    for (let x = -WEST; x < -20; x += 9 + rw() * 12)
        farPines += pine(x, HORIZON - 30 + rw() * 30, 28 + rw() * 30, 12 + rw() * 8, rw, 0.16, lit);
    const ridgeL = pane(
        "ridge",
        0.08,
        `${o ? `<ellipse class="wrap" cx="${moon.x}" cy="${HORIZON - 110}" rx="520" ry="210" fill="url(#wrap)"/>` : ""}<path d="${ridge(rand, rw, HORIZON - 120, 70, 40)}" fill="var(--ridge)" opacity=".75"/><g fill="url(#pineFar)">${farPines}</g>
         <rect x="${-WEST}" y="${HORIZON - 160}" width="${W + WEST}" height="220" fill="url(#haze)"/>`,
    );

    const home = c.cottage;
    let backPines = "";
    for (let x = -40; x < W + 40; x += 22 + rand() * 30) {
        const h = 90 + rand() * 110;
        backPines += pine(x, HORIZON + 40 + rand() * 20, h, h * (0.32 + rand() * 0.1), rand, 0.24, lit);
    }
    let midPines = "";
    for (let x = -40; x < W + 40; x += 40 + rand() * 60) {
        if (home && Math.abs(x - home.x) < 80 * (home.s ?? 1)) continue;
        const h = 170 + rand() * 190;
        midPines += pine(x, HORIZON + 78 + rand() * 30, h, h * (0.3 + rand() * 0.1), rand, 0.42, lit);
    }
    let brush = "";
    for (let x = -20; x < W + 20; x += 14 + rand() * 18) {
        if (home && Math.abs(x - home.x) < 40 * (home.s ?? 1)) continue;
        brush += `<ellipse cx="${f(x)}" cy="${f(HORIZON + 84 + rand() * 10)}" rx="${f(16 + rand() * 22)}" ry="${f(8 + rand() * 12)}"/>`;
    }
    for (let x = -WEST; x < -50; x += 22 + rw() * 30) {
        const h = 90 + rw() * 110;
        backPines += pine(x, HORIZON + 40 + rw() * 20, h, h * (0.32 + rw() * 0.1), rw, 0.24, lit);
    }
    for (let x = -WEST; x < -80; x += 40 + rw() * 60) {
        const h = 170 + rw() * 190;
        midPines += pine(x, HORIZON + 78 + rw() * 30, h, h * (0.3 + rw() * 0.1), rw, 0.42, lit);
    }
    for (let x = -WEST; x < -40; x += 14 + rw() * 18)
        brush += `<ellipse cx="${f(x)}" cy="${f(HORIZON + 84 + rw() * 10)}" rx="${f(16 + rw() * 22)}" ry="${f(8 + rw() * 12)}"/>`;
    // The floor's own edge, the west's included, and the ground the midwood stands on just below it.
    const westEdge = `M${-WEST} ${HORIZON + 68} C${-800} ${HORIZON + 78} ${-400} ${HORIZON + 64} 0 ${HORIZON + 70}`;
    const edge = `${westEdge} C400 ${HORIZON + 50} 1200 ${HORIZON + 90} ${W} ${HORIZON + 60}`;
    // Hidden under the floor from the opening view; the walk home draws the floor down past it.
    const ground = `<path d="${edge} V${HORIZON + 180} H${-WEST}Z" transform="translate(0 4)" fill="var(--floor-far)"/>`;
    const foot = H - 115;
    const beams = (c.beams ?? [0.42, 0.55]).map((bx, i) => {
        const x = bx * W;
        const fx = x - lit * 200;
        const shaft = (dx: number, half: number, op: number) =>
            `<polygon points="${f(moon.x - half * 0.1)},${moon.y} ${f(moon.x + half * 0.1)},${moon.y} ${f(fx + dx + half)},${foot} ${f(fx + dx - half)},${foot}" opacity="${op}"/>`;
        if (o)
            return `<g class="beam" style="--delay:-${i * 4}s" fill="url(#shaft)" filter="url(#feather)">${shaft(-120, 44, 0.55)}${shaft(0, 100, 1)}${shaft(100, 30, 0.7)}</g><ellipse cx="${f(fx)}" cy="${foot}" rx="320" ry="80" fill="url(#glade)"/>`;
        return `<polygon class="beam" style="--delay:-${i * 4}s" points="${f(x - 35)},0 ${f(x + 35)},0 ${f(fx + 90)},${foot} ${f(fx - 90)},${foot}" fill="url(#beam)"/><ellipse cx="${f(fx)}" cy="${foot}" rx="320" ry="80" fill="url(#glade)"/>`;
    });
    const wrapMid = o
        ? `<ellipse class="wrap" cx="${moon.x}" cy="${HORIZON}" rx="440" ry="180" fill="url(#wrap)"/>`
        : "";
    const hearthWrap =
        o && home
            ? `<ellipse class="hearth-wrap" cx="${f(home.x + 20 * (home.s ?? 1))}" cy="${HORIZON + 20}" rx="${f(170 * (home.s ?? 1))}" ry="${f(100 * (home.s ?? 1))}" fill="url(#hearthSoft)"/>`
            : "";
    const puffs = home
        ? [0, 1, 2]
              .map((i) => {
                  const s = home.s ?? 1;
                  const [cx, cy] = [home.x + 25 * s, HORIZON + 46 - 60 * s];
                  return sway(
                      cx,
                      cy,
                      "smoke",
                      `--delay:-${i * 3}s`,
                      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(6 * s)}" fill="var(--fog)" filter="url(#blur6)"/>`,
                  );
              })
              .join("")
        : "";
    const midL = pane(
        "midwood",
        0.2,
        `<g fill="url(#pineFar)" opacity=".9">${backPines}</g><rect x="${-WEST}" y="${HORIZON - 40}" width="${W + WEST}" height="180" fill="url(#haze)"/>${wrapMid}${ground}<g fill="url(#pineMid)">${midPines}</g><g fill="var(--mid)">${brush}</g>${hearthWrap}${home ? (o ? cottageLit(home) : cottage(home)) : ""}<rect x="${-WEST}" y="${HORIZON - 60}" width="${W + WEST}" height="200" fill="url(#haze)"/>`,
        "",
        puffs,
    );

    const p = c.path ?? { to: 0.5, from: 0.5 };
    const tx = p.to * W;
    const fx = p.from * W;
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
        if (o)
            return `<g class="bloom" style="--delay:-${f(rand() * 9)}s"><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 8)}" ry="${f(r * 2)}" fill="url(#bloomGlow)" opacity=".7"/><circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 9)}" fill="url(#bloomGlow)" opacity=".25"/><circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 2.6)}" fill="url(#bloomGlow)"/><path d="M${f(x)} ${f(y)}q${f(2 * s)} ${f(-9 * s)} 0 ${f(-18 * s)}" stroke="var(--moss)" stroke-width="${f(1.2 * s)}" fill="none"/><g fill="var(--bloom)">${petals}</g><circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 0.5)}" style="fill:color-mix(in oklab, var(--bloom), white 70%)"/></g>`;
        return `<g class="bloom" style="--delay:-${f(rand() * 9)}s"><circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 6)}" fill="url(#bloomGlow)"/><path d="M${f(x)} ${f(y)}q${f(2 * s)} ${f(-9 * s)} 0 ${f(-18 * s)}" stroke="var(--moss)" stroke-width="${f(1.2 * s)}" fill="none"/><g fill="var(--bloom)">${petals}</g><circle cx="${f(x)}" cy="${f(y - 18 * s)}" r="${f(r * 0.45)}" fill="var(--hearth)"/></g>`;
    };
    const pd = c.pond;
    const inPond = (px: number, py: number, pad = 0): boolean =>
        Boolean(pd && ((px - pd.x) / (pd.rx + pad)) ** 2 + ((py - pd.y) / (pd.rx * 0.2 + pad * 0.4)) ** 2 < 1);
    const stone = (x: number, y: number, r: number): string =>
        `<ellipse cx="${f(x)}" cy="${f(y + r * 0.5)}" rx="${f(r * 1.6)}" ry="${f(r * 0.35)}" fill="rgb(0 0 0 / .3)" filter="url(#blur2)"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.3)}" ry="${f(r * 0.8)}" fill="url(#rock)"/><ellipse cx="${f(x - r * 0.2)}" cy="${f(y - r * 0.55)}" rx="${f(r * 0.9)}" ry="${f(r * 0.3)}" fill="url(#snowFace)" opacity=".7"/>`;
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
        if (!offPath(x, y, r * 2) || inPond(x, y, r * 2)) continue;
        stones += stone(x, y, r);
    }
    let drifts = "";
    for (let i = 0; i < 16; i++) {
        const y = HORIZON + 90 + rand() * (H - HORIZON - 90);
        const x = rand() * W;
        const rx = 60 + (y - HORIZON) * 0.6 * (0.6 + rand() * 0.6);
        if (!offPath(x, y, rx * 0.3) || inPond(x, y, 40)) continue;
        drifts += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(rx * 0.14)}" fill="url(#drift)"/>`;
    }
    const saps: [number, number, number, string][] = (c.saplings ?? []).map(([x, y, h]) => [
        x,
        y,
        h,
        pine(x, y, h, h * 0.56, rand, 0.45, lit),
    ]);
    let saplings = "";
    for (const [x, y, h, tree] of saps) {
        saplings += `<ellipse cx="${f(x + h * 0.2)}" cy="${f(y)}" rx="${f(h * 0.32)}" ry="${f(h * 0.05)}" fill="rgb(0 0 0 / .35)" filter="url(#blur2)"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(h * 0.4)}" ry="${f(h * 0.08)}" fill="url(#drift)"/>${tree}`;
    }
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
        const blob =
            `M${mid(pts[19], pts[0])}` +
            pts.map((pt, k) => `Q${f(pt[0])} ${f(pt[1])} ${mid(pt, pts[(k + 1) % 20])}`).join("") +
            "Z";
        pondDefs = `<clipPath id="pondClip"><path d="${blob}"/></clipPath>`;
        const mirror = (by: number, body: string) => `<g transform="matrix(1 0 0 -0.8 0 ${f(by * 1.8)})">${body}</g>`;
        let refl = "";
        for (let px = x - rx; px < x + rx; px += 12 + rand() * 16) {
            const by = y - halfH(px);
            const h = 16 + rand() * 34;
            refl += mirror(by, pine(px, by, h, h * 0.4, rand));
        }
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
            if (Math.abs(xx - x) + w > halfW(yy) * 0.92) continue;
            shimmer += `<ellipse class="shimmer" style="--delay:-${f(rand() * 7)}s" cx="${f(xx)}" cy="${f(yy)}" rx="${f(w)}" ry="1.3" fill="var(--moon)" opacity="${f(0.25 + rand() * 0.35)}" filter="url(#blur2)"/>`;
        }
        for (const a of [0.12, 0.35, 0.6, 0.88]) {
            const bx = x + Math.cos(Math.PI * a) * rx * 1.04;
            const by = y + Math.sin(Math.PI * a) * ry * 1.35 + 6;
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
        drifts += `<ellipse cx="${f(-WEST + rw() * (WEST - rx))}" cy="${f(y)}" rx="${f(rx)}" ry="${f(rx * 0.14)}" fill="url(#drift)"/>`;
    }
    let seam = "";
    let cast = "";
    let dapple = "";
    if (o) {
        const floorTop = `${edge} V${HORIZON + 140} H${-WEST}Z`;
        seam = `<path d="${floorTop}" transform="translate(0 -16)" fill="var(--floor-far)" opacity=".5" filter="url(#soft)"/><g fill="var(--fog)" opacity=".16" filter="url(#soft)">${Array.from({ length: 6 }, () => `<ellipse cx="${f(ro() * W)}" cy="${f(HORIZON + 66 + ro() * 30)}" rx="${f(180 + ro() * 220)}" ry="${f(10 + ro() * 8)}"/>`).join("")}</g>`;
        const shadow = (sx: number, sy: number, len: number, wd: number) =>
            `<polygon points="${f(sx - wd)},${f(sy)} ${f(sx + wd)},${f(sy)} ${f(sx - lit * len + wd * 2.2)},${f(sy + len * 0.32)} ${f(sx - lit * len - wd * 2.2)},${f(sy + len * 0.32)}"/>`;
        for (let k = 0; k < 14; k++) {
            const sx = ro() * W;
            if (home && Math.abs(sx - home.x) < 70 * (home.s ?? 1)) continue;
            cast += shadow(sx, HORIZON + 92 + ro() * 14, 160 + ro() * 160, 8 + ro() * 8);
        }
        if (home) cast += shadow(home.x, HORIZON + 48, 120 * (home.s ?? 1), 22 * (home.s ?? 1));
        dapple = `<g class="dapple" fill="var(--moonlight)" filter="url(#blur2)">${Array.from({ length: 34 }, () => {
            const dy = HORIZON + 120 + ro() ** 0.8 * (H - HORIZON - 120);
            const dx = ro() * W;
            const r = 4 + (dy - HORIZON) * 0.04 * (0.5 + ro());
            return inPond(dx, dy, 10)
                ? ""
                : `<ellipse cx="${f(dx)}" cy="${f(dy)}" rx="${f(r * 1.8)}" ry="${f(r * 0.5)}" opacity="${f(0.25 + ro() * 0.35)}"/>`;
        }).join("")}</g>`;
        cast = `<g class="cast" style="fill:color-mix(in oklab, var(--mid), var(--sky-top) 30%)" filter="url(#blur6)">${cast}</g>`;
    }
    const floorL = pane(
        "floor",
        0.35,
        `<path d="${edge} V${H} H${-WEST}Z" fill="url(#floorGrad)"/>
         ${seam}<path d="M${f(fx - 260)} ${H} C${f(fx - 120)} ${H - 150} ${f(tx - 40)} ${HORIZON + 130} ${f(tx - 6)} ${HORIZON + 72} L${f(tx + 6)} ${HORIZON + 72} C${f(tx + 50)} ${HORIZON + 130} ${f(fx + 140)} ${H - 150} ${f(fx + 260)} ${H}Z" fill="url(#pathFade)" opacity=".9"/>
         ${cast}${dapple}${beams.join("")}<g filter="url(#blur6)">${drifts}</g>${pond}${stones}<g fill="url(#pineMid)">${saplings}</g><g fill="url(#blade)">${grass}</g>`,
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
            .join("") + pane("near canopy", 0.6, "", "", canopy(c.canopy ?? [], rand, lit, o));

    const n = c.motes ?? 12;
    const motes = (
        cls: string,
        d: number,
        count: number,
        seed: number,
        [top, span]: [number, number],
        [s0, s1]: [number, number],
        dy: number,
        blur: number,
        op: number,
        west = 0,
    ) =>
        `<div class="layer motes ${cls}" style="--d:${d}">${Array.from({ length: count + west }, (_, i) => {
            const r = rng(seed + i);
            return `<span style="left:${f(r() * 100 - (i < count ? 0 : 100))}%;top:${f(top + r() * span)}%;--dur:${f(14 + r() * 12)}s;--delay:-${f(r() * 20)}s;--dx:${f((r() - 0.5) * dy * 1.5)}px;--dy:${-dy}px;--s:${f(s0 + r() * (s1 - s0))};--b:${f(blur * (0.6 + r() * 0.8))}px;--o:${op}"></span>`;
        }).join("")}</div>`;
    const motesFar = motes("far", 0.22, n, 300, [50, 14], [0.3, 0.55], 14, 0, 0.55, n);
    const motesMid = motes("mid", 0.38, n, 100, [55, 36], [0.7, 1.2], 40, 0, 0.85);
    const motesNear = motes("near", 0.8, Math.ceil(n / 4), 500, [25, 65], [2, 3.2], 90, 2.2, 0.6);
    const flakes = (
        cls: string,
        d: number,
        count: number,
        seed: number,
        [s0, s1]: [number, number],
        blur: number,
        op: number,
    ) =>
        `<div class="layer snowfall ${cls}" style="--d:${d}">${Array.from({ length: count }, (_, i) => {
            const r = rng(seed + i);
            return `<span style="left:${f(r() * 100)}%;top:${f(-10 + r() * 40)}%;--dur:${f(30 + r() * 18)}s;--delay:-${f(r() * 48)}s;--dx:${f((r() - 0.5) * 120)}px;--s:${f(s0 + r() * (s1 - s0))};--b:${f(blur * (0.6 + r() * 0.8))}px;--o:${op}"></span>`;
        }).join("")}</div>`;
    const snowMid = o ? flakes("mid", 0.38, 12, 700, [0.8, 1.3], 0.6, 0.4) : "";
    const snowNear = o ? flakes("near", 0.8, 2, 800, [2, 2.8], 1.4, 0.3) : "";

    return `<div class="wood${o ? " optics" : ""}" aria-hidden="true">${sky}${starsL}${ridgeL}<div class="fog fog-far"></div>${midL}${motesFar}<div class="fog fog-mid"></div>${floorL}${glowL}${motesMid}${snowMid}${nearL}${motesNear}${snowNear}<div class="fog fog-near"></div><div class="vignette"></div><svg class="grain"><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0"/></filter><rect width="100%" height="100%" filter="url(#grain)"/></svg></div>`;
}
