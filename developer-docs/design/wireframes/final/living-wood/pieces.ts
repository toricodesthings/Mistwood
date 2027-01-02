// Everything the three living-wood options add, drawn with the wood's own pigments and shape builders (src/shapes.ts).
// It all goes into panes the wood already has, so no option adds a layer.
import { foliage, grow, stamp, use, type Point } from "/src/shapes";

const f = (n: number) => Math.round(n * 10) / 10;
export type Rand = () => number;
export function rng(seed: number): Rand {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const times = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i));
const mix = (a: string, b: string, k: number) => `style="fill:color-mix(in oklab, var(--${a}), var(--${b}) ${k}%)"`;

// Draws a piece in place at a scale, radii and line widths included; `flip` mirrors it.
export const put = (body: string, x: number, y: number, s = 1, flip = false, wide = s) =>
    stamp(body.replace(/ (r|stroke-width)="([\d.]+)"/g, (_, k, n) => ` ${k}="${f(Number(n) * s)}"`), x, y, flip ? -wide : wide, s);

// The path's centre, half-width and depth at a height, as wood.ts lays it.
export function lane(t: number): { x: number; y: number; half: number; s: number } {
    return { x: 360 + 312 * t ** 1.4, y: 672 + 328 * t, half: 6 + 254 * t ** 1.5, s: 0.8 + 2.4 * t };
}

// ---------- Trees ----------
// Two crowns serve every tree, bush and high bough: each is drawn once, about 0,0, and placed with `use`.
const CROWN = 84;
interface Elder {
    crown: string;
    trunk: string;
    top: Point;
}
function elder(n: number, r: Rand, lean: number): Elder {
    const [h, w] = [200, 10];
    const tilt = 0.2 + lean;
    const { d, tips } = grow({ from: [0, -h * 0.1], angle: -Math.PI / 2 + tilt, len: h * 0.74, w }, r);
    const seats = tips.filter((_, i) => i % 4 !== 3);
    const top = [0, 1].map((k) => Math.round(seats.reduce((sum, q) => sum + q[k], 0) / seats.length)) as Point;
    // The root reaches up inside the leaning limb, and winds the same way, so the two fill as one trunk.
    const cx = h * 0.1 * Math.tan(tilt);
    const root = `M${f(cx + w * 0.9)} ${-h * 0.2}Q${w * 1.05} ${-h * 0.05} ${w * 1.8} 2L${-w * 1.8} 2Q${-w * 1.15} ${-h * 0.05} ${f(cx - w * 0.9)} ${-h * 0.2}Z`;
    return {
        crown: foliage({ id: `cr${n}`, at: [0, 0], r: CROWN, tips: seats.map(([x, y]) => [x - top[0], y - top[1]]) }, r, 1),
        trunk: `<path d="${root}" fill="var(--bark)"/><path d="${d}" fill="var(--bark)"/>`,
        top,
    };
}
export const crown = (n: 0 | 1, x: number, y: number, sx: number, sy = sx) => use(`crown${n}`, x, y, sx, sy);

// ---------- Vines and moss ----------
// Leaves and moss snap to a few whole-number shapes: repeated exactly, they compress to almost nothing.
const at0 = (x: number, y: number) => `${Math.round(x)} ${Math.round(y)}`;
const leaf = (x0: number, y0: number, a0: number, n0: number): string => {
    const [x, y, n] = [Math.round(x0), Math.round(y0), n0 < 14 ? 12 : 17];
    const a = (Math.round((a0 / Math.PI) * 6) * Math.PI) / 6;
    const at = (l: number, o: number) =>
        `${x + Math.round((Math.cos(a) * l - Math.sin(a) * o) * n)} ${y + Math.round((Math.sin(a) * l + Math.cos(a) * o) * n)}`;
    return `M${x} ${y}Q${at(0.35, 0.55)} ${at(1, 0)}Q${at(0.35, -0.55)} ${x} ${y}Z`;
};
export function vine(r: Rand, x: number, y: number, len: number, n = 11): string {
    const bend = (r() - 0.5) * 22;
    const on = (t: number): Point => [x + bend * Math.sin(t * 2.6), y + len * t];
    const count = Math.round(len / n);
    const leaves = times(count, (i) => {
        const t = (i + 0.6) / count;
        return leaf(...on(t), Math.PI / 2 + (i % 2 ? 1 : -1) * (0.75 + r() * 0.4), n * (1.15 - t * 0.5));
    }).join("");
    const [mx, my] = on(0.5);
    const [ex, ey] = on(1);
    return `<path d="M${x} ${y}Q${f(mx + bend * 0.4)} ${f(my)} ${f(ex)} ${f(ey)}" stroke="var(--bark)" stroke-width="1.6" fill="none"/><path d="${leaves}"/>`;
}
export const vines = (r: Rand, list: [number, number, number][], n = 11) =>
    `<g fill="var(--moss)">${list.map(([x, y, len]) => vine(r, x, y, len, n)).join("")}</g>`;

// Old-man's-beard: soft, wavering drapes hung close together along a bough, longest in the middle.
export function beard(r: Rand, x: number, y: number, w: number, len: number): string {
    const n = Math.round(w / 10);
    const tone = ["", ""];
    for (let i = 0; i < n; i++) {
        const bx = x + (i / n) * w;
        const l = len * (0.35 + r() * 0.65) * Math.sin(((i + 0.8) / (n + 0.6)) * Math.PI) ** 0.6;
        const k = 3 + r() * 5;
        const wd = 4 + r() * 4;
        tone[i % 2] += `M${Math.round(bx - wd)} ${Math.round(y)}Q${Math.round(bx - wd - k)} ${Math.round(y + l * 0.35)} ${Math.round(bx - 1)} ${Math.round(y + l * 0.6)}Q${Math.round(bx + k * 0.6)} ${Math.round(y + l * 0.8)} ${Math.round(bx - 1)} ${Math.round(y + l)}Q${Math.round(bx + k + 2)} ${Math.round(y + l * 0.8)} ${Math.round(bx + 2)} ${Math.round(y + l * 0.55)}Q${Math.round(bx + wd - k * 0.4)} ${Math.round(y + l * 0.3)} ${Math.round(bx + wd)} ${Math.round(y)}Z`;
    }
    return `<path d="${tone[0]}" ${mix("moss", "leaf", 70)}/><path d="${tone[1]}" ${mix("moss", "leaf", 25)} opacity=".8"/>`;
}

// Ivy winding up a near trunk on two stems, thick at the root and thinning out, its younger leaves lit.
export function ivy(r: Rand, x: number, w: number, top: number, n: number): string {
    const tone = ["", ""];
    const wind = (t: number, k: number) => x + Math.sin(t * 7 + k * 2.4) * w * (0.3 - t * 0.1);
    const stems = [0, 1]
        .map((k) => `M${times(9, (i) => at0(wind(i / 8, k), 1000 - (i / 8) * (1000 - top) * (1 - k * 0.35))).join("L")}`)
        .join("");
    for (let i = 0; i < n; i++) {
        const t = r() ** 1.35;
        const k = i % 2;
        const y = 1000 - t * (1000 - top) * (1 - k * 0.35);
        const side = r() < 0.5 ? -1 : 1;
        tone[i % 5 ? 0 : 1] += leaf(wind(t, k) + side * r() * w * 0.1 * (1.4 - t), y, Math.PI / 2 + side * (0.5 + r() * 0.9), 12 + r() * 9);
    }
    return `<path d="${stems}" stroke="var(--moss)" stroke-width="1.8" fill="none" opacity=".45"/><path d="${tone[0]}" ${mix("moss", "near", 48)}/><path d="${tone[1]}" ${mix("moss", "near", 8)}/>`;
}
// A low cushion of moss.
export function moss(r: Rand, x0: number, y0: number, rx: number, ry: number): string {
    const [n, x, y] = [7, Math.round(x0), Math.round(y0)];
    const p = times(n, (i): Point => {
        const a = (i / n) * Math.PI * 2;
        const k = 0.8 + r() * 0.35;
        return [Math.round(Math.cos(a) * rx * k), Math.round(Math.sin(a) * ry * k)];
    });
    const mid = (a: Point, b: Point) => at0(x + Math.round((a[0] + b[0]) / 2), y + Math.round((a[1] + b[1]) / 2));
    return `M${mid(p[n - 1], p[0])}${p.map((q, i) => `Q${x + q[0]} ${y + q[1]} ${mid(q, p[(i + 1) % n])}`).join("")}Z`;
}
// Small cushions of it gathered in a few colonies down one flank of a trunk, never one smooth shape.
export const cushions = (r: Rand, x: number, y: number, h: number, n = 9) =>
    `<path d="${times(n * 2, (i) => {
        const size = i % 3;
        return moss(rng(size), x + (r() - 0.6) * 20, y + (size / 2 - 0.5) * h + (r() - 0.5) * 62, 4 + size * 2, 5 + size * 1.6);
    }).join("")}" ${mix("moss", "near", 40)}/>`;

// ---------- Low growth ----------
const frond = (a: number, l: number): string => {
    const on = (t: number, o: number) => {
        const b = a + (a < -Math.PI / 2 ? -1 : 1) * t * 0.75;
        return `${Math.round(Math.cos((a + b) / 2) * l * t - Math.sin(b) * o)} ${Math.round(Math.sin((a + b) / 2) * l * t + Math.cos(b) * o)}`;
    };
    const teeth = [0.2, 0.36, 0.52, 0.68, 0.84];
    const side = (k: number, ts: number[]) =>
        ts.map((t) => `L${on(t - 0.03, k * 1)}L${on(t + 0.07, k * (5 * Math.sin(Math.min(1, t + 0.15) * 2.9) + 1.5))}`).join("");
    return `M0 0${side(-1, teeth)}L${on(1, 0)}${side(1, [...teeth].reverse())}Z`;
};
const fern = [-2.75, -2.25, -1.8, -1.35, -0.9, -0.4].map((a, i) => frond(a, 30 + (i % 2) * 7)).join("");
const fernLit = [-2.05, -1.1].map((a) => frond(a, 25)).join("");
const shroom = (x: number, h: number, w: number) =>
    `<path d="M${x - 1.3} 0Q${x - 0.6} ${-h / 2} ${x - 1} ${-h}L${x + 1} ${-h}Q${x + 0.8} ${-h / 2} ${x + 1.5} 0Z" ${mix("bloom", "bark", 45)}/><path d="M${x - w} ${-h + 1}Q${x - w * 0.8} ${-h - w * 1.05} ${x} ${-h - w * 1.05}Q${x + w * 0.8} ${-h - w * 1.05} ${x + w} ${-h + 1}Q${x} ${-h + 2.6} ${x - w} ${-h + 1}Z" ${mix("bloom", "moss", 40)}/><path d="M${x - w * 0.9} ${-h + 0.9}Q${x} ${-h - 1.6} ${x + w * 0.9} ${-h + 0.9}Q${x} ${-h + 2.6} ${x - w * 0.9} ${-h + 0.9}Z" fill="var(--bloom)"/>`;
const shrooms = `<ellipse cx="0" cy="-6" rx="30" ry="19" fill="url(#bloomGlow)" opacity=".6"/>${shroom(-8, 9, 5)}${shroom(1, 17, 7.5)}${shroom(10, 6, 4)}`;
// A wood lily: a stem, two leaves and an open trumpet that holds the light.
const petal = [-2.7, -2.13, -1.57, -1, -0.44].map((a) => {
    const at = (l: number, o: number) => `${f(5 + Math.cos(a + o) * l)} ${f(-25 + Math.sin(a + o) * l * 0.85)}`;
    return `M5 -23Q${at(7, -0.45)} ${at(11, 0)}Q${at(7, 0.45)} 5 -23Z`;
}).join("");
const lily = `<circle cx="5" cy="-27" r="19" fill="url(#bloomGlow)" opacity=".75"/><path d="M0 0Q-1 -14 5 -23" stroke="var(--moss)" stroke-width="1.4" fill="none"/><path d="M0 0Q-12 -5 -14 -14Q-4 -11 0 0ZM0 -1Q10 -3 13 -11Q3 -10 0 -1Z" fill="var(--moss)"/><path d="${petal}" fill="var(--bloom)"/><circle cx="5" cy="-25" r="2.2" fill="var(--hearth-core)"/>`;
const blade = times(6, (i) => {
    const x = (i - 2.5) * 2.4;
    const l = [13, 21, 27, 24, 18, 11][i];
    const e = (i - 2.5) * 3.6;
    return `M${f(x - 1)} 0Q${f(x + e * 0.2)} ${f(-l * 0.6)} ${f(x + e)} ${-l}Q${f(x + e * 0.3 + 1)} ${f(-l * 0.5)} ${f(x + 1)} 0Z`;
}).join("");

export function symbolsFor(r: Rand, leans: [number, number], extra: Record<string, string> = {}): string {
    const trees = leans.map((lean, n) => elder(n, r, lean));
    const bodies: Record<string, string> = {
        fern: `<path d="${fern}" ${mix("moss", "near", 26)}/><path d="${fernLit}" ${mix("moss", "grass-lit", 22)} opacity=".8"/>`,
        bush: crown(0, 0, -20, 0.58, 0.44),
        shrooms,
        lily,
        sprig: `<path d="${blade}" fill="url(#blade)"/>`,
        post,
        perch,
        ...extra,
    };
    for (const [n, { crown: body, trunk, top }] of trees.entries()) {
        bodies[`crown${n}`] = body;
        bodies[`elder${n}`] = trunk + crown(n as 0 | 1, ...top, 1);
    }
    return Object.entries(bodies)
        .map(([id, body]) => `<symbol id="${id}" overflow="visible">${body}</symbol>`)
        .join("");
}
export type Plant = [id: string, x: number, y: number, s: number];
export const plant = (list: Plant[], r: Rand) =>
    [...list].sort((a, b) => a[2] - b[2]).map(([id, x, y, s]) => use(id, x, y, r() < 0.5 ? -s : s, s)).join("");

// Grass and moss that have crept onto the trodden path; every patch leaves a way through.
export function overgrown(r: Rand, spots: [t: number, u: number][]): string {
    let mats = "";
    const tufts: Plant[] = [];
    for (const [t, u] of spots) {
        const { x, y, half, s } = lane(t);
        const cx = x + half * u;
        mats += moss(r, cx, y, 15 * s, 3.4 * s);
        for (let i = 0; i < 4; i++) tufts.push(["sprig", cx + (r() - 0.5) * 24 * s, y + (r() - 0.4) * 4 * s, s * (0.3 + r() * 0.28)]);
    }
    return `<path d="${mats}" fill="var(--moss)" opacity=".5"/>${plant(tufts, r)}`;
}
export function steps(r: Rand, ts: number[]): string {
    const slabs = ts.map((t, i) => {
        const { x, y, half, s } = lane(t);
        return [x + half * (i % 2 ? 0.16 : -0.14), y, 13 * s, 3.6 * s] as const;
    });
    const all = (dy: number) => slabs.map(([x, y, rx, ry]) => moss(r, x, y + dy, rx, ry)).join("");
    return `<path d="${all(3)}" fill="var(--shadow-scene)" opacity=".4"/><path d="${all(0)}" ${mix("path", "bark-rim", 32)} opacity=".8"/>`;
}

// ---------- Lights ----------
const lantern = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y + 7}" r="42" fill="url(#hearthGlow)"/><path d="M${x - 6} ${y + 1}L${x + 6} ${y + 1}L${x + 4.6} ${y + 14}L${x - 4.6} ${y + 14}Z" fill="url(#hearthCore)"/><path d="M${x} ${y + 1}L${x} ${y + 14}M${x - 5.4} ${y + 7}L${x + 5.4} ${y + 7}" stroke="var(--bark)" stroke-width="0.9"/><path d="M${x - 9.5} ${y + 1.4}Q${x - 3} ${y - 2} ${x} ${y - 7}Q${x + 3} ${y - 2} ${x + 9.5} ${y + 1.4}Q${x} ${y + 3.4} ${x - 9.5} ${y + 1.4}ZM${x - 5.2} ${y + 13.6}L${x + 5.2} ${y + 13.6}L${x + 3.6} ${y + 16.4}L${x - 3.6} ${y + 16.4}Z" fill="var(--bark)"/><path d="M${x - 8.6} ${y + 0.8}Q${x - 3} ${y - 2.6} ${x} ${y - 7}Q${x + 2.4} ${y - 3} ${x + 5.4} ${y - 0.8}Q${x - 1} ${y - 0.6} ${x - 8.6} ${y + 0.8}Z" fill="var(--moss)"/>`;
// Wooden post with a crook: its lantern leans over the path.
const post = `<ellipse cx="12" cy="1" rx="52" ry="10" fill="url(#hearthGlow)"/><ellipse cx="0" cy="1" rx="8" ry="2" fill="url(#contactAO)"/><path d="M-3 1Q-1.4 -30 -2.2 -66L1.4 -66Q1.6 -30 3 1Z" fill="var(--bark)"/><path d="M-0.5 -60Q2 -73 10 -72Q15 -71 14 -63M0 -48Q6 -56 7 -70" stroke="var(--bark)" stroke-width="2.2" fill="none"/><path d="M1.4 -2Q0.8 -30 0.6 -64" stroke="var(--hearth)" stroke-width="0.8" fill="none" opacity=".5"/><path d="M-7 1Q-6 -4.6 -1 -5Q4.6 -4.6 6 1Z" fill="var(--moss)"/>${lantern(14, -57)}`;
// A squat lantern on a mossy stone, for the near edge of the path.
const perch = `<ellipse cx="0" cy="1" rx="46" ry="10" fill="url(#hearthGlow)"/><ellipse cx="0" cy="1" rx="14" ry="3" fill="url(#contactAO)"/><path d="M-11 1Q-13 -7 -7 -10Q0 -12.5 7 -10Q12 -7 11 1Q0 4 -11 1Z" fill="url(#rock)"/><path d="M-10.6 -5Q-6 -11.6 0 -11.6Q6 -11.6 10 -5.4Q6 -7 3 -4.6Q-1 -8 -4 -4Q-7 -7 -10.6 -5Z" fill="var(--moss)"/>${lantern(0, -27)}`;
// A lantern on a cord, hung from a bough: 0,0 is where the cord is tied. Its light is wider and fainter than a path lamp's.
export const hung = (len: number) =>
    `<path d="M0 0L0 ${len - 6}" stroke="var(--bark)" stroke-width="1.2"/>${lantern(0, len)
        .replace('r="42" fill="url(#hearthGlow)"', 'r="58" fill="url(#hearthSoft)" opacity=".8"')
        .replace('fill="url(#hearthCore)"', 'fill="url(#hearthCore)" opacity=".72"')}`;

// A lamp beside the path, its arm toward it: `gap` is how far it stands off the edge.
export function lamp(id: "post" | "perch", t: number, side: 1 | -1, gap: number, k = 0.95): string {
    const { x, y, half, s } = lane(t);
    return use(id, x + side * (half + gap * s), y, -side * s * k, s * k);
}

// Pin-point lights resting in the leaves and grass: painted, so they cost no animation.
export const glints = (list: [number, number, number?][]) =>
    list.map(([x, y, s = 1]) => `<circle cx="${x}" cy="${y}" r="${f(11 * s)}" fill="url(#hearthGlow)"/><circle cx="${x}" cy="${y}" r="${f(1.7 * s)}" fill="var(--hearth-core)"/>`).join("");

// ---------- Where it all goes ----------
export interface Dress {
    defs?: string;
    /** Behind the cottage, among the midwood pines. */
    mid?: string;
    /** On the floor, behind the wood's own grass. */
    floorBack?: string;
    /** On the floor, over the path and grass. */
    floor?: string;
    /** On the near trunks. */
    left?: string;
    right?: string;
    /** Hung from a near trunk's two boughs, upper then lower, behind their leaves so they sway with them. */
    hangLeft?: string[];
    hangRight?: string[];
    /** Still boughs across the top of the frame. */
    canopy?: string;
    /** Hung in the swaying canopy boughs, by bough: 0 and 1 on the left, 2 and 3 on the right. */
    boughs?: string[];
}
const before = (html: string, mark: string, add = "", from = 0): string => {
    if (!add) return html;
    const i = html.indexOf(mark, from);
    if (i < 0) throw new Error(`The wood no longer has ${mark}`);
    // Chrome gives scattered pieces a layer each unless they share a backing as large as the pane: 223 layers become 185.
    const block = add.startsWith("<symbol") ? add : `<rect x="-1200" width="2800" height="1000" fill-opacity=".004"/>${add}`;
    return html.slice(0, i) + block + html.slice(i);
};
export function dress(html: string, d: Dress): string {
    let out = before(html, '<symbol id="far0"', d.defs);
    out = before(out, '<g class="cottage"', d.mid);
    out = before(out, '<g fill="url(#blade)">', d.floorBack);
    out = before(out, "</svg>", d.floor, out.indexOf('<g fill="url(#blade)">'));
    out = before(out, "</svg>", d.left, out.indexOf("near trunk-l"));
    out = before(out, "</svg>", d.right, out.indexOf("near trunk-r"));
    out = before(out, "</svg>", d.canopy, out.indexOf("near canopy"));
    // Fireflies take the place of some of the snow, so as many lights drift as before.
    const snow = out.indexOf("snowfall mid");
    out = out.slice(0, snow) + out.slice(snow).replace(/(?:<span[^>]*><\/span>){7}/, "");
    for (const [trunk, bodies] of [["near trunk-l", d.hangLeft], ["near trunk-r", d.hangRight]] as const) {
        let at = out.indexOf(trunk);
        for (const body of bodies ?? []) {
            at = out.indexOf("<use", out.indexOf('class="sway leaf"', at));
            out = out.slice(0, at) + body + out.slice(at);
            at += body.length;
        }
    }
    for (const [i, body] of (d.boughs ?? []).entries()) {
        let at = out.indexOf("near canopy");
        for (let k = 0; k <= i; k++) at = out.indexOf('class="sway leaf"', at + 1);
        out = before(out, "</svg>", body, at);
    }
    return out;
}
