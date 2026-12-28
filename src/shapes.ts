// Build-time geometry for the wood: seeded noise, soft outlines, and the few variants every pine, tuft, stone and drift reuses.

type Rand = () => number;
export type Point = [x: number, y: number];

const PINE = { slim: 0.86, hem: 6, droop: 0.06, lift: 0.24 };
const f = (n: number): number => Math.round(n * 10) / 10;
const at = ([x, y]: Point): string => `${f(x)} ${f(y)}`;
const range = <T>(n: number, fn: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => fn(i));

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

// Ten units to the stone's radius.
const stone = (lit: number): string =>
    `<ellipse cx="${-lit * 4.8}" cy="4.8" rx="16.5" ry="3.6" fill="url(#shadowSoft)"/><ellipse cx="0" cy="4.5" rx="10.5" ry="2.4" fill="url(#contactAO)"/>` +
    `<ellipse cx="0" cy="0" rx="13" ry="8" fill="url(#rock)"/><ellipse cx="${lit * 2.4}" cy="-5.2" rx="8.8" ry="2.8" fill="url(#snowFace)" opacity=".75"/>`;

// A hundred units to the drift's half-width.
const drift = (lit: number): string =>
    `<path d="M-100 2.8Q${lit * 18} -16.1 100 2.1Q0 13.3 -100 2.8Z" fill="url(#drift)"/>` +
    `<path class="frost" d="M-42 -3.5Q${lit * 18} -13.4 62 -1.4Q${lit * 18} -7.8 -42 -3.5Z" fill="url(#snowFace)" opacity=".15"/>`;

export const COUNT = { far: 8, back: 7, mid: 8, tuft: 8, stone: 1, drift: 1 };
export type Kind = keyof typeof COUNT;

export function variants(r: Rand, lit: number): Record<Kind, string[]> {
    const draw: Record<Kind, () => string> = {
        far: () => pine(r, 2, 0.16, lit),
        back: () => pine(r, 3, 0.24, lit),
        mid: () => pine(r, PINE.hem, 0.42, lit),
        tuft: () => tuft(r),
        stone: () => stone(lit),
        drift: () => drift(lit),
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
