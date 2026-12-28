// The wood's undergrowth, painted at build time over the base wood: more trees, moss, flowers, lamps, and the pond's keepers.
import { backed, farBark } from "./surfaces";
import { lightDefs, warmed, type Light, type Piece } from "./lamplight";
import { f, foliage, grow, lane, rng, stamp, use, type Path, type Point, type Rand } from "./shapes";

const times = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i));
const mix = (a: string, b: string, k: number) => `style="fill:color-mix(in oklab, var(--${a}), var(--${b}) ${k}%)"`;

// Draws a piece in place at a scale, radii and line widths included.
const put = (body: string, x: number, y: number, s = 1) =>
    stamp(
        body.replace(/ (r|stroke-width)="([\d.]+)"/g, (_, k, n) => ` ${k}="${f(Number(n) * s)}"`),
        x,
        y,
        s,
        s,
    );

// A spot on the path: its centre, half-width and scale at t, from the cottage door (0) to the viewer's feet (1).
const spot = (path: Path, t: number) => ({ ...lane(path, t), y: 672 + 328 * t, s: 0.8 + 2.4 * t });

// Two crowns serve every tree and bush: each is drawn once, about 0,0, and placed with `use`.
const CROWN = 84;
interface Elder {
    crown: string;
    limb: string;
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
    const limb = root + d;
    return {
        limb,
        crown: foliage(
            { id: `cr${n}`, at: [0, 0], r: CROWN, tips: seats.map(([x, y]) => [x - top[0], y - top[1]]) },
            r,
            1,
        ),
        trunk: `<ellipse cy="1" rx="34" ry="4" fill="url(#contactAO)"/><g fill="url(#bough)"><path id="limb${n}" d="${limb}"/></g>${farBark(tilt, w)}`,
        top,
    };
}
const crown = (n: 0 | 1, x: number, y: number, sx: number, sy = sx) => use(`crown${n}`, x, y, sx, sy);

// Leaves and moss snap to a few whole-number shapes: repeated exactly, they compress to almost nothing.
const at0 = (x: number, y: number) => `${Math.round(x)} ${Math.round(y)}`;
const leaf = (x0: number, y0: number, a0: number, n0: number): string => {
    const [x, y, n] = [Math.round(x0), Math.round(y0), n0 < 14 ? 12 : 17];
    const a = (Math.round((a0 / Math.PI) * 6) * Math.PI) / 6;
    const at = (l: number, o: number) =>
        `${x + Math.round((Math.cos(a) * l - Math.sin(a) * o) * n)} ${y + Math.round((Math.sin(a) * l + Math.cos(a) * o) * n)}`;
    return `M${x} ${y}Q${at(0.35, 0.55)} ${at(1, 0)}Q${at(0.35, -0.55)} ${x} ${y}Z`;
};
// Ivy winding up a near trunk on two stems, thick at the root and thinning out, its younger leaves lit.
function ivy(r: Rand, x: number, w: number, top: number, n: number): string {
    const tone = ["", ""];
    const wind = (t: number, k: number) => x + Math.sin(t * 7 + k * 2.4) * w * (0.3 - t * 0.1);
    const stems = [0, 1]
        .map(
            (k) => `M${times(9, (i) => at0(wind(i / 8, k), 1000 - (i / 8) * (1000 - top) * (1 - k * 0.35))).join("L")}`,
        )
        .join("");
    for (let i = 0; i < n; i++) {
        const t = r() ** 1.35;
        const k = i % 2;
        const y = 1000 - t * (1000 - top) * (1 - k * 0.35);
        const side = r() < 0.5 ? -1 : 1;
        tone[i % 5 ? 0 : 1] += leaf(
            wind(t, k) + side * r() * w * 0.1 * (1.4 - t),
            y,
            Math.PI / 2 + side * (0.5 + r() * 0.9),
            12 + r() * 9,
        );
    }
    return `<path d="${stems}" stroke="var(--moss)" stroke-width="1.8" fill="none" opacity=".45"/><path d="${tone[0]}" ${mix("moss", "near", 48)}/><path d="${tone[1]}" ${mix("moss", "near", 8)}/>`;
}
// A low cushion of moss.
function moss(r: Rand, x0: number, y0: number, rx: number, ry: number): string {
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
const cushions = (r: Rand, x: number, y: number, h: number, n = 9) =>
    `<path d="${times(n * 2, (i) => {
        const size = i % 3;
        return moss(
            rng(size),
            x + (r() - 0.6) * 20,
            y + (size / 2 - 0.5) * h + (r() - 0.5) * 62,
            4 + size * 2,
            5 + size * 1.6,
        );
    }).join("")}" ${mix("moss", "near", 40)}/>`;

// The shade a small plant sits in.
const contact = (rx: number, cy = 0) => `<ellipse cy="${cy}" rx="${rx}" ry="${f(rx * 0.16)}" fill="url(#contactAO)"/>`;

const frond = (a: number, l: number): string => {
    const on = (t: number, o: number) => {
        const b = a + (a < -Math.PI / 2 ? -1 : 1) * t * 0.75;
        return `${Math.round(Math.cos((a + b) / 2) * l * t - Math.sin(b) * o)} ${Math.round(Math.sin((a + b) / 2) * l * t + Math.cos(b) * o)}`;
    };
    const teeth = [0.2, 0.36, 0.52, 0.68, 0.84];
    const side = (k: number, ts: number[]) =>
        ts
            .map(
                (t) => `L${on(t - 0.03, k * 1)}L${on(t + 0.07, k * (5 * Math.sin(Math.min(1, t + 0.15) * 2.9) + 1.5))}`,
            )
            .join("");
    return `M0 0${side(-1, teeth)}L${on(1, 0)}${side(1, [...teeth].reverse())}Z`;
};
const FRONDS = [-2.75, -2.25, -1.8, -1.35, -0.9, -0.4].map((a, i) => frond(a, 30 + (i % 2) * 7));
const ferns = () => {
    const back = FRONDS.join("");
    const lit = [-2.05, -1.1].map((a) => frond(a, 25)).join("");
    return `${contact(20)}<path d="${back}" ${mix("moss", "near", 26)}/><path d="${lit}" ${mix("moss", "grass-lit", 22)} opacity=".8"/>`;
};
const shroom = (x: number, h: number, w: number) =>
    `<path d="M${x - 1.3} 0Q${x - 0.6} ${-h / 2} ${x - 1} ${-h}L${x + 1} ${-h}Q${x + 0.8} ${-h / 2} ${x + 1.5} 0Z" ${mix("bloom", "bark", 45)}/><path d="M${x - w} ${-h + 1}Q${x - w * 0.8} ${-h - w * 1.05} ${x} ${-h - w * 1.05}Q${x + w * 0.8} ${-h - w * 1.05} ${x + w} ${-h + 1}Q${x} ${-h + 2.6} ${x - w} ${-h + 1}Z" ${mix("bloom", "moss", 40)}/><path d="M${x - w * 0.9} ${-h + 0.9}Q${x} ${-h - 1.6} ${x + w * 0.9} ${-h + 0.9}Q${x} ${-h + 2.6} ${x - w * 0.9} ${-h + 0.9}Z" fill="var(--bloom)"/>`;
const shrooms = () =>
    `<ellipse cx="0" cy="-6" rx="30" ry="19" fill="url(#bloomGlow)" opacity=".6"/>${shroom(-8, 9, 5)}${shroom(1, 17, 7.5)}${shroom(10, 6, 4)}`;
// A wood lily: a stem, two leaves and an open trumpet that holds the light.
const lily = () => {
    const petal = [-2.7, -2.13, -1.57, -1, -0.44]
        .map((a) => {
            const at = (l: number, o: number) => `${f(5 + Math.cos(a + o) * l)} ${f(-25 + Math.sin(a + o) * l * 0.85)}`;
            return `M5 -23Q${at(7, -0.45)} ${at(11, 0)}Q${at(7, 0.45)} 5 -23Z`;
        })
        .join("");
    return `<circle cx="5" cy="-27" r="19" fill="url(#bloomGlow)" opacity=".75"/><path d="M0 0Q-1 -14 5 -23" stroke="var(--moss)" stroke-width="1.4" fill="none"/><path d="M0 0Q-12 -5 -14 -14Q-4 -11 0 0ZM0 -1Q10 -3 13 -11Q3 -10 0 -1Z" fill="var(--moss)"/><path d="${petal}" fill="url(#petal)"/><circle cx="5" cy="-25" r="2.2" style="fill:color-mix(in oklab, var(--bloom), white 80%)"/>`;
};
const blades = () =>
    times(6, (i) => {
        const x = (i - 2.5) * 2.4;
        const l = [13, 21, 27, 24, 18, 11][i];
        const e = (i - 2.5) * 3.6;
        return `M${f(x - 1)} 0Q${f(x + e * 0.2)} ${f(-l * 0.6)} ${f(x + e)} ${-l}Q${f(x + e * 0.3 + 1)} ${f(-l * 0.5)} ${f(x + 1)} 0Z`;
    }).join("");

type Plant = [id: string, x: number, y: number, s: number];
// The plants a lantern can light, as the outline their symbol draws.
const OUTLINE: Record<string, () => string> = { sprig: () => blades(), fern: () => FRONDS.join("") };
const outline = (d: string, x: number, y: number, sx: number, sy: number) =>
    stamp(`<path d="${d}"/>`, x, y, sx, sy).slice(9, -3);
const plant = (list: Plant[], r: Rand, lit: Piece[]) =>
    [...list]
        .sort((a, b) => a[2] - b[2])
        .map(([id, x, y, s]) => {
            const sx = r() < 0.5 ? -s : s;
            if (id in OUTLINE)
                lit.push({ at: [x, y], half: 14 * s, d: outline(OUTLINE[id](), x, y, sx, s), solid: id === "fern" });
            return use(id, x, y, sx, s);
        })
        .join("");

// Grass and moss that have crept onto the trodden path; every patch leaves a way through.
function overgrown(path: Path, r: Rand, spots: [t: number, u: number][], lit: Piece[]): string {
    let mats = "";
    const tufts: Plant[] = [];
    for (const [t, u] of spots) {
        const { x, y, half, s } = spot(path, t);
        const cx = x + half * u;
        mats += moss(r, cx, y, 15 * s, 3.4 * s);
        for (let i = 0; i < 4; i++)
            tufts.push(["sprig", cx + (r() - 0.5) * 24 * s, y + (r() - 0.4) * 4 * s, s * (0.3 + r() * 0.28)]);
    }
    return `<path d="${mats}" fill="var(--moss)" opacity=".5"/>${plant(tufts, r, lit)}`;
}
function steps(path: Path, r: Rand, ts: number[]): string {
    const slabs = ts.map((t, i) => {
        const { x, y, half, s } = spot(path, t);
        return [x + half * (i % 2 ? 0.16 : -0.14), y, 13 * s, 3.6 * s] as const;
    });
    const all = (dy: number) => slabs.map(([x, y, rx, ry]) => moss(r, x, y + dy, rx, ry)).join("");
    const [under, top] = [all(3), all(0)];
    // The lip that faces the moon shows past the slab's own top.
    return `<path d="${under}" fill="var(--shadow-scene)" opacity=".4"/><path d="${top}" ${mix("path", "bark-rim", 78)} opacity=".45" transform="translate(1.2 -1.5)"/><path d="${top}" ${mix("path", "bark-rim", 26)} opacity=".88"/>`;
}

// The glass holds the dark of the trees on one side and a glint of the moon on the other. `glow` and `glass` are the light's own attributes, so a hanging lantern can burn lower than a path lamp.
const lantern = (x: number, y: number, moon: 1 | -1, glow = `r="42" fill="url(#hearthGlow)"`, glass = "") =>
    `<circle cx="${x}" cy="${y + 7}" ${glow}/><path d="M${x - 6} ${y + 1}L${x + 6} ${y + 1}L${x + 4.6} ${y + 14}L${x - 4.6} ${y + 14}Z" fill="url(#hearthCore)"${glass}/><path d="M${x - moon * 6} ${y + 1}L${x - moon * 3.6} ${y + 1}L${x - moon * 2.8} ${y + 14}L${x - moon * 4.6} ${y + 14}Z" fill="var(--mid)" fill-opacity=".2"/><path d="M${x + moon * 4.5} ${y + 3}L${x + moon * 3.8} ${y + 10}" stroke="var(--moon)" stroke-width="1.1" stroke-opacity=".5" stroke-linecap="round" fill="none"/><path d="M${x} ${y + 1}L${x} ${y + 14}M${x - 5.4} ${y + 7}L${x + 5.4} ${y + 7}" stroke="var(--bark)" stroke-width="0.9"/><path d="M${x - 9.5} ${y + 1.4}Q${x - 3} ${y - 2} ${x} ${y - 7}Q${x + 3} ${y - 2} ${x + 9.5} ${y + 1.4}Q${x} ${y + 3.4} ${x - 9.5} ${y + 1.4}ZM${x - 5.2} ${y + 13.6}L${x + 5.2} ${y + 13.6}L${x + 3.6} ${y + 16.4}L${x - 3.6} ${y + 16.4}Z" fill="var(--bark)"/><path d="M${x - 8.6} ${y + 0.8}Q${x - 3} ${y - 2.6} ${x} ${y - 7}Q${x + 2.4} ${y - 3} ${x + 5.4} ${y - 0.8}Q${x - 1} ${y - 0.6} ${x - 8.6} ${y + 0.8}Z" fill="var(--moss)"/><path d="M${x - 7.4} ${y + 1.8}Q${x} ${y + 3.2} ${x + 7.4} ${y + 1.8}" stroke="var(--hearth)" stroke-width="0.9" stroke-opacity=".6" fill="none"/>`;
// Wooden post with a crook: its lantern leans over the path.
const post = () =>
    `<ellipse cx="12" cy="1" rx="52" ry="10" fill="url(#hearthGlow)"/><ellipse cx="0" cy="1" rx="8" ry="2" fill="url(#contactAO)"/><path d="M-3 1Q-1.4 -30 -2.2 -66L1.4 -66Q1.6 -30 3 1Z" fill="var(--bark)"/><path d="M-0.5 -60Q2 -73 10 -72Q15 -71 14 -63M0 -48Q6 -56 7 -70" stroke="var(--bark)" stroke-width="2.2" fill="none"/><path d="M1.4 -68.6Q4.6 -76.4 10 -75Q13.8 -74.2 14.8 -70.4Q11.4 -73.2 8 -72.6Q4 -72 1.4 -68.6Z" fill="var(--rime)" fill-opacity=".85"/><path d="M1.4 -2Q0.8 -30 0.6 -64" stroke="var(--hearth)" stroke-width="0.8" fill="none" opacity=".5"/><path d="M-7 1Q-6 -4.6 -1 -5Q4.6 -4.6 6 1Z" fill="var(--moss)"/>${lantern(14, -57, -1)}`;
// A squat lantern on a mossy stone, for the near edge of the path.
const perch = () =>
    `<ellipse cx="0" cy="1" rx="46" ry="10" fill="url(#hearthGlow)"/><ellipse cx="0" cy="1" rx="14" ry="3" fill="url(#contactAO)"/><path d="M-11 1Q-13 -7 -7 -10Q0 -12.5 7 -10Q12 -7 11 1Q0 4 -11 1Z" fill="url(#rock)"/><path d="M-10.6 -5Q-6 -11.6 0 -11.6Q6 -11.6 10 -5.4Q6 -7 3 -4.6Q-1 -8 -4 -4Q-7 -7 -10.6 -5Z" fill="var(--moss)"/>${lantern(0, -27, 1)}`;
// A lantern on a cord, hung from a bough: 0,0 is where the cord is tied. Its light is wider and fainter than a path lamp's.
const hung = (len: number, moon: 1 | -1) =>
    `<path d="M0 0L0 ${len - 6}" stroke="var(--bark)" stroke-width="1.2"/>${lantern(0, len, moon, `r="58" fill="url(#hearthSoft)" opacity=".8"`, ` opacity=".72"`)}`;

// A lamp beside the path, its arm toward it: `gap` is how far it stands off the edge.
type Lamp = [id: "post" | "perch", t: number, side: 1 | -1, gap: number, k: number];
function lamp(path: Path, [id, t, side, gap, k]: Lamp): { body: string; light: Light } {
    const { x: cx, y, half, s } = spot(path, t);
    const x = cx + side * (half + gap * s);
    const size = s * k;
    const [arm, flame] = id === "post" ? [-side * 14 * size, 50] : [0, 20];
    return {
        // Only the post leans; a perch keeps its glint on the side of the moon.
        body: use(id, x, y, id === "post" ? -side * size : size, size),
        light: { id: `lit${id}${t * 100}`, x: x + arm, y: y - flame * size, foot: y, reach: 88 * size },
    };
}
const LAMPS: Lamp[] = [
    ["post", 0.16, 1, 14, 0.9],
    ["perch", 0.4, -1, 14, 1.1],
    ["perch", 0.74, 1, 8, 0.95],
];
const BOATS = [
    [1172, 806, 1],
    [1272, 826, 1.25],
    [1236, 790, 0.7],
];
/** The lanterns hung from each near trunk's boughs, upper then lower: where each cord is tied, its length and scale. */
const CORDS: Record<"left" | "right", [x: number, y: number, len: number, s: number][]> = {
    left: [
        [322, 196, 74, 1.5],
        [226, 494, 50, 1.3],
    ],
    right: [
        [1338, 262, 66, 1.5],
        [1392, 498, 46, 1.3],
    ],
};
const hangingLight = (side: "left" | "right") =>
    CORDS[side].map(([x, y, len, s], i): Light => {
        const flame = y + (len + 7) * s;
        return { id: `hung${side}${i}`, x, y: flame, foot: flame, reach: 100 * s };
    });

// Pin-point lights resting in the leaves and grass: painted, so they cost no animation.
const glints = (list: [number, number, number?][]) =>
    list
        .map(
            ([x, y, s = 1]) =>
                `<circle cx="${x}" cy="${y}" r="${f(11 * s)}" fill="url(#hearthGlow)"/><circle cx="${x}" cy="${y}" r="${f(1.7 * s)}" fill="var(--hearth-core)"/>`,
        )
        .join("");

// The wood's keepers: stone hares so old that moss has made them hoods. They only watch the water.
const STONE = `style="fill:color-mix(in oklab, var(--floor), var(--bark-rim) 26%)"`;
const HARE_BODY = "M-17 1Q-22 -20 -10 -29Q-14 -44 1 -46Q15 -44 12 -29Q21 -18 17 1Q0 5 -17 1Z";
const HARE = `M-7 -40Q-15 -62 -9 -72Q-2 -66 -1 -44ZM3 -43Q3 -66 12 -71Q16 -60 8 -39Z${HARE_BODY}`;
const hare = () =>
    `<ellipse cx="-5" cy="1" rx="24" ry="4.5" fill="url(#shadowSoft)"/><ellipse cx="0" cy="1" rx="18" ry="3.4" fill="url(#contactAO)"/><path d="${HARE}" ${STONE}/><path d="${HARE_BODY}" fill="url(#rock)" opacity=".5"/><path d="M3 -45.5Q14 -43 11.4 -29Q20 -18 16.4 -1Q15 -17 7.6 -27Q11 -38 3 -45.5Z" fill="var(--bark-rim)" opacity=".3"/><path d="M-12 -35Q-12 -46 1 -47.4Q14 -46 12.6 -36Q9 -41 5 -37.6Q1 -42 -4 -38Q-8 -41 -12 -35ZM-9.6 -71Q-3 -66 -2.4 -54Q-6 -58 -9 -56Q-12 -64 -9.6 -71ZM-18.6 -12Q-18 -24 -10 -28Q-10 -20 -13 -18Q-14 -12 -18.6 -12Z" fill="var(--moss)"/><path d="M-7.4 -31Q-4.8 -27.6 -2.2 -31M3.6 -31Q6.2 -27.6 8.8 -31M-0.4 -26.4L1.8 -26.4" stroke="var(--shadow-scene)" stroke-width="1.7" fill="none"/><path d="M-6 -4Q-7 -13 0 -14Q7 -13 6 -4" stroke="var(--shadow-scene)" stroke-width="1" fill="none" opacity=".45"/>`;
// Leaf boats, each with a small flame, and what the water gives back.
const boat = `<ellipse cx="0" cy="4" rx="32" ry="8" fill="url(#hearthGlow)"/><ellipse cx="0" cy="13" rx="3" ry="8" fill="var(--hearth)" opacity=".3"/><circle cx="0" cy="-6" r="24" fill="url(#hearthGlow)"/><path d="M-12 0Q0 8 13 -2Q5 1 0 1Q-6 1 -12 0Z" fill="var(--moss)"/><path d="M-4.6 1L-4 -10Q0 -12 4 -10L4.6 1Q0 2.6 -4.6 1Z" fill="url(#hearthCore)"/>`;
const pads = (list: [number, number, number][]) =>
    `<path d="${list.map(([x, y, s]) => `M${x} ${y}L${x + 11 * s} ${y - 2 * s}Q${x + 14 * s} ${y + 4 * s} ${x} ${y + 4.6 * s}Q${x - 14 * s} ${y + 4 * s} ${x - 13 * s} ${y - 0.6 * s}Q${x - 9 * s} ${y - 5 * s} ${x + 5 * s} ${y - 4 * s}Z`).join("")}" style="fill:color-mix(in oklab, var(--moss), var(--grass-lit) 18%)"/>`;

const bank: Plant[] = [
    ["lily", 1016, 800, 1.3],
    ["lily", 1040, 772, 1],
    ["lily", 1062, 846, 1.6],
    ["lily", 1096, 870, 1.7],
    ["lily", 1036, 872, 1.5],
    ["lily", 1428, 868, 1.6],
    ["lily", 1346, 906, 1.3],
    ["lily", 1176, 760, 0.8],
    ["lily", 1200, 756, 0.7],
    ["lily", 262, 800, 1.3],
    ["lily", 236, 830, 1.5],
    ["lily", 288, 850, 1.7],
    ["lily", 246, 900, 2.1],
    ["lily", 296, 930, 2.2],
    ["lily", 250, 742, 0.8],
    ["lily", 272, 730, 0.7],
    ["lily", 872, 940, 2.1],
    ["lily", 926, 960, 2.3],
    ["lily", 838, 906, 1.6],
    ["shrooms", 1150, 900, 1.8],
    ["shrooms", 352, 966, 2],
    ["shrooms", 484, 742, 0.9],
    ["shrooms", 980, 916, 1.6],
    ["shrooms", 1300, 940, 2],
    ["bush", 200, 716, 1.1],
    ["bush", 470, 704, 0.8],
    ["bush", 1084, 716, 0.9],
    ["bush", 1428, 720, 1.2],
    ["bush", 1010, 992, 2],
    ["fern", 222, 868, 1.6],
    ["fern", 1176, 770, 0.8],
    ["fern", 1240, 928, 1.7],
    ["fern", 520, 790, 1.2],
    ["fern", 400, 992, 2],
];

function symbolsFor(trees: Elder[]): string {
    const bodies: Record<string, string> = {
        fern: ferns(),
        bush: contact(28, -6) + crown(0, 0, -20, 0.58, 0.44),
        shrooms: shrooms(),
        lily: lily(),
        sprig: `<path d="${blades()}" fill="url(#blade)"/>`,
        post: post(),
        perch: perch(),
        hare: hare(),
        boat,
    };
    for (const [n, { crown: body, trunk, top }] of trees.entries()) {
        bodies[`crown${n}`] = body;
        bodies[`elder${n}`] = trunk + crown(n as 0 | 1, ...top, 1);
    }
    return Object.entries(bodies)
        .map(([id, body]) => `<symbol id="${id}" overflow="visible">${body}</symbol>`)
        .join("");
}

/** Where the midwood's elder trees stand. */
export const ELDERS = [208, 470, 1080, 1405];

export interface Undergrowth {
    defs: string;
    /** Behind the cottage, among the midwood pines. */
    mid: string;
    /** On the floor, behind the wood's own grass. */
    floorBack: string;
    /** On the floor, over the path and grass. */
    floor: string;
    /** In the pond: what it gives back of its bank, and the leaves on its bed. */
    mirror: string;
    /** On the near trunks. */
    left: string;
    right: string;
    /** Every light that stands on the floor or the water, and what stands near enough to catch it. */
    lights: Light[];
    lit: Piece[];
    /** The ferns and hares, which this module lights itself because they stand in front of the grass. */
    rooted: Piece[];
    lightLeft: Light[];
    lightRight: Light[];
    /** Hung from a near trunk's two boughs, upper then lower, behind their leaves so they sway with them. */
    hangLeft: string[];
    hangRight: string[];
}

export function undergrowth(path: Path): Undergrowth {
    const r = rng(127);
    const trees = [0.05, -0.1].map((lean, n) => elder(n, r, lean));
    const lit: Piece[] = [];
    const rooted: Piece[] = [
        { at: [1262, 768], half: 17, d: outline(HARE, 1262, 768, -0.95, 0.95) },
        { at: [1316, 772], half: 12, d: outline(HARE, 1316, 772, -0.7, 0.7) },
        { at: [1392, 872], half: 21, d: outline(HARE, 1392, 872, -1.25, 1.25) },
    ];
    const lamps = LAMPS.map((l) => lamp(path, l));
    const lights: Light[] = [
        ...lamps.map((l) => l.light),
        { id: "litbank", x: 1130, y: 744, foot: 764, reach: 88 },
        ...BOATS.map(([x, y, s], i): Light => ({ id: `litboat${i}`, x, y: y - 6 * s, foot: y, reach: 58 * s })),
    ];
    const [lightLeft, lightRight] = [hangingLight("left"), hangingLight("right")];
    const hang = (side: "left" | "right") =>
        CORDS[side].map(([x, y, len, s]) => put(hung(len, side === "left" ? 1 : -1), x, y, s));
    return {
        lights,
        lit,
        rooted,
        lightLeft,
        lightRight,
        defs:
            symbolsFor(trees) +
            lightDefs([...lights, ...lightLeft, ...lightRight]) +
            `<linearGradient id="bounce" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--lamplight)" stop-opacity=".17"/><stop offset=".6" stop-color="var(--lamplight)" stop-opacity="0"/></linearGradient>`,
        mid: backed(
            use("elder0", ELDERS[0], 672, 1.8, 1.8) +
                use("elder1", ELDERS[1], 676, 1.6, 1.6) +
                use("elder0", ELDERS[2], 690, 1.7, 1.7) +
                use("elder1", ELDERS[3], 690, -2.1, 2.1) +
                // Hearth light on the two trunks that stand by the cottage, each on the side it faces.
                use("limb0", ELDERS[0], 672, 1.8, 1.8, ` fill="url(#warm0)"`) +
                use("limb1", ELDERS[1], 676, 1.6, 1.6, ` fill="url(#warm1)"`),
            [0, 80, 1600, 620],
        ),
        floorBack: backed(
            pads([
                [1110, 806, 1.2],
                [1146, 822, 1.4],
                [1092, 822, 1],
                [1330, 846, 1.4],
                [1180, 842, 1.2],
            ]) +
                BOATS.map(([x, y, s]) => use("boat", x, y, s, s)).join("") +
                steps(path, r, [0.12, 0.2, 0.3, 0.42, 0.56, 0.72, 0.88]) +
                overgrown(
                    path,
                    r,
                    [
                        [0.18, 0.7],
                        [0.28, -0.7],
                        [0.4, 0.66],
                        [0.5, -0.66],
                        [0.64, 0.6],
                        [0.72, -0.72],
                        [0.86, 0.6],
                        [0.92, -0.4],
                    ],
                    lit,
                ),
        ),
        floor: backed(
            use("hare", 1262, 768, -0.95, 0.95) +
                use("hare", 1316, 772, -0.7, 0.7) +
                lamps[0].body +
                use("perch", 1130, 764, 1, 1) +
                plant(bank, r, rooted) +
                // The lit path gives a little back to the undersides of the two bushes beside it.
                use("cr0", 200, 694, 0.64, 0.48, ` fill="url(#bounce)"`) +
                use("cr0", 470, 688, 0.46, 0.35, ` fill="url(#bounce)"`) +
                lamps[1].body +
                use("hare", 1392, 872, -1.25, 1.25) +
                lamps[2].body +
                glints([
                    [1210, 880],
                    [300, 770, 0.8],
                    [1360, 748, 0.8],
                    [905, 900],
                    [430, 720, 0.8],
                ]) +
                warmed(lights, rooted),
        ),
        mirror:
            `<path d="${[1180, 1206, 1236, 1258, 1300, 1322, 1348].map((x, i) => leaf(x, 838 + (i % 3) * 5, i * 1.3, 12)).join("")}" fill="var(--path)"/>` +
            stamp(`<g fill="var(--bark)"><path d="${trees[0].limb}"/></g>`, ELDERS[2], 690, 1.7, -1.7) +
            stamp(`<g fill="var(--bark)"><path d="${trees[1].limb}"/></g>`, ELDERS[3], 690, -2.1, -2.1) +
            stamp(`<path d="${HARE}" ${STONE}/>`, 1262, 768, -0.95, -0.95) +
            stamp(`<path d="${HARE}" ${STONE}/>`, 1316, 772, -0.7, -0.7) +
            `<ellipse cx="1130" cy="784" rx="14" ry="18" fill="url(#hearthGlow)"/>` +
            // Each lily that stands behind the water lets its light down into it.
            bank
                .filter(([id, x, y]) => id === "lily" && x > 1100 && y < 770)
                .map(
                    ([, x, y, s]) =>
                        `<ellipse cx="${x}" cy="${f(y + 27 * s)}" rx="${f(9 * s)}" ry="${f(26 * s)}" fill="url(#bloomGlow)"/>`,
                )
                .join(""),
        left: backed(cushions(r, 152, 620, 320, 14) + ivy(r, 106, 120, 500, 90), [30, 440, 170, 560]),
        right: backed(cushions(r, 1470, 580, 260, 11) + ivy(r, 1506, 120, 500, 90), [1430, 430, 160, 570]),
        hangLeft: hang("left"),
        hangRight: hang("right"),
    };
}
