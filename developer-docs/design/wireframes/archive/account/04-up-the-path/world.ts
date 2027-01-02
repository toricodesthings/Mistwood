// New pieces of the same wood, in wood.ts's 1600×1000 viewBox and painted with its pigments and gradients.
// Each is placed relative to something that already exists (the cottage, the path, a trunk), so the world stays one.
import type { Composition } from "/src/wood";

const W = 1600;
const H = 1000;
const HORIZON = 600;
const f = (n: number) => Math.round(n * 10) / 10;

// wood.ts's own path and cottage geometry, so props land on them.
export function pathAt(c: Composition, t: number): [x: number, y: number, half: number] {
    const p = c.path ?? { from: 0.5, to: 0.5 };
    const y = HORIZON + 72 + t * (H - HORIZON - 72);
    return [p.to * W + (p.from - p.to) * W * t ** 1.4, y, 6 + 254 * t ** 1.5];
}
export function home(c: Composition, u: number, v = 0): [x: number, y: number, s: number] {
    const { x, s = 1 } = c.cottage!;
    return [x + (2 + u * 32) * s, HORIZON + 46 - (v + u * 5) * s, s];
}
export const front = (c: Composition, px: number): [number, number, number] => {
    const { x, s = 1 } = c.cottage!;
    return [x + px * s, HORIZON + 46, s];
};

const glow = (x: number, y: number, r: number) =>
    `<circle class="hearth-glow" cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#hearthGlow)"/>`;
const shadow = (x: number, y: number, rx: number) =>
    `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(rx * 0.16)}" fill="rgb(0 0 0 / .35)" filter="url(#blur2)"/>`;

/** A post lantern at the path's edge; its light pools on the snow. */
export function lantern([x, y]: [number, number], s: number): string {
    const top = y - 46 * s;
    return `<g>${shadow(x + 6 * s, y, 12 * s)}<ellipse class="hearth-glow" cx="${f(x)}" cy="${f(y + 2 * s)}" rx="${f(34 * s)}" ry="${f(7 * s)}" fill="url(#hearthGlow)"/>
        ${glow(x, top + 5 * s, 30 * s)}
        <path d="M${f(x - 1.4 * s)} ${f(y)}V${f(top)}h${f(2.8 * s)}V${f(y)}Z" fill="var(--bark)"/>
        <path d="M${f(x - 5 * s)} ${f(top)}h${f(10 * s)}l${f(-2 * s)} ${f(-3.5 * s)}h${f(-6 * s)}Z" fill="var(--bark)"/>
        <rect class="lantern" x="${f(x - 3.6 * s)}" y="${f(top + 0.5 * s)}" width="${f(7.2 * s)}" height="${f(9 * s)}" rx="${f(1.2 * s)}" fill="var(--hearth)"/>
        <path d="M${f(x)} ${f(top + 0.5 * s)}v${f(9 * s)}" stroke="var(--bark)" stroke-width="${f(0.7 * s)}"/>
        <ellipse class="frost" cx="${f(x)}" cy="${f(top - 3.6 * s)}" rx="${f(3.6 * s)}" ry="${f(1.1 * s)}" fill="var(--snow)"/></g>`;
}

/** Lanterns along the path, alternating sides; s0 is the size where the path meets the cottage, nearer ones grow. */
export function pathLanterns(c: Composition, ts: number[], s0: number): string {
    return ts
        .map((t, i) => {
            const [x, y, half] = pathAt(c, t);
            const s = s0 * (1 + 3 * t);
            return lantern([x + (i % 2 ? 1 : -1) * (half + 16 * s), y], s);
        })
        .join("");
}

/** Split logs stacked against a wall, snow on top. */
export function woodpile([x, y]: [number, number], s: number, n = 4): string {
    let ends = "";
    for (let row = 0; row < 3; row++)
        for (let k = 0; k < n - row; k++) {
            const cx = x + (k - (n - row - 1) / 2) * 6.4 * s;
            const cy = y - 3.2 * s - row * 5.6 * s;
            ends += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(3 * s)}"/>`;
        }
    const w = n * 3.4 * s;
    return `<g>${shadow(x + 4 * s, y + s, w * 1.1)}<g style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 30%)" stroke="var(--bark)" stroke-width="${f(0.6 * s)}">${ends}</g>
        <path d="M${f(x - w)} ${f(y - 15 * s)}Q${f(x)} ${f(y - 19.5 * s)} ${f(x + w)} ${f(y - 15 * s)}Q${f(x)} ${f(y - 14 * s)} ${f(x - w)} ${f(y - 15 * s)}Z" fill="var(--snow)" class="frost"/></g>`;
}

/** A split-rail fence through the given foot points (far to near), snow along the top rail. */
export function fence(pts: [number, number, number][]): string {
    let posts = "";
    let rails = "";
    let snow = "";
    pts.forEach(([x, y, s], i) => {
        posts += `<path d="M${f(x - 1.2 * s)} ${f(y)}V${f(y - 16 * s)}h${f(2.4 * s)}V${f(y)}Z"/>`;
        const next = pts[i + 1];
        if (!next) return;
        const [nx, ny, ns] = next;
        for (const [h, hn] of [[13 * s, 13 * ns], [7 * s, 7 * ns]])
            rails += `M${f(x)} ${f(y - h)}L${f(nx)} ${f(ny - hn)}`;
        snow += `M${f(x)} ${f(y - 14.2 * s)}L${f(nx)} ${f(ny - 14.2 * ns)}`;
    });
    const s0 = pts[pts.length - 1][2];
    return `<g fill="var(--bark)">${posts}</g><path d="${rails}" stroke="var(--bark)" stroke-width="${f(2.4 * s0)}" stroke-linecap="round"/>
        <path class="frost" d="${snow}" stroke="var(--snow)" stroke-width="${f(1.1 * s0)}" stroke-linecap="round" opacity=".85"/>`;
}

/** A bench under a window, a lantern left on it. */
export function bench([x, y]: [number, number], s: number): string {
    return `<g>${shadow(x + 4 * s, y + s, 16 * s)}<path d="M${f(x - 13 * s)} ${f(y - 7 * s)}h${f(26 * s)}v${f(2 * s)}h${f(-26 * s)}Z M${f(x - 11 * s)} ${f(y - 5 * s)}h${f(1.8 * s)}v${f(5 * s)}h${f(-1.8 * s)}Z M${f(x + 9.2 * s)} ${f(y - 5 * s)}h${f(1.8 * s)}v${f(5 * s)}h${f(-1.8 * s)}Z" fill="var(--bark)"/>
        <ellipse class="frost" cx="${f(x - 4 * s)}" cy="${f(y - 7.2 * s)}" rx="${f(8 * s)}" ry="${f(0.9 * s)}" fill="var(--snow)"/>
        ${glow(x + 7 * s, y - 10 * s, 18 * s)}<rect class="lantern" x="${f(x + 5 * s)}" y="${f(y - 12.5 * s)}" width="${f(4 * s)}" height="${f(5.5 * s)}" rx="${f(0.8 * s)}" fill="var(--hearth)"/></g>`;
}

/** Flat stones set into the path, near the door. */
export function steppingStones(c: Composition, ts: number[]): string {
    return ts
        .map((t, i) => {
            const [x, y, half] = pathAt(c, t);
            const r = 6 + t * 30;
            const dx = (i % 2 ? 0.25 : -0.25) * half;
            return `<ellipse cx="${f(x + dx)}" cy="${f(y + r * 0.2)}" rx="${f(r * 1.2)}" ry="${f(r * 0.3)}" fill="rgb(0 0 0 / .3)" filter="url(#blur2)"/><ellipse cx="${f(x + dx)}" cy="${f(y)}" rx="${f(r)}" ry="${f(r * 0.28)}" style="fill:color-mix(in oklab, var(--path), var(--bark-rim) 30%)"/><ellipse class="frost" cx="${f(x + dx - r * 0.1)}" cy="${f(y - r * 0.06)}" rx="${f(r * 0.6)}" ry="${f(r * 0.1)}" fill="url(#snowFace)" opacity=".7"/>`;
        })
        .join("");
}

/** A lantern hung from a bough on a short rope. */
export function hangingLantern([x, y]: [number, number], drop: number, s: number): string {
    const ly = y + drop;
    return `<path d="M${f(x)} ${f(y)}V${f(ly)}" stroke="var(--bark)" stroke-width="${f(0.8 * s)}"/>${glow(x, ly + 7 * s, 46 * s)}
        <path d="M${f(x - 5 * s)} ${f(ly + 2 * s)}h${f(10 * s)}l${f(-2 * s)} ${f(-3 * s)}h${f(-6 * s)}Z" fill="var(--bark)"/>
        <rect class="lantern" x="${f(x - 3.8 * s)}" y="${f(ly + 2 * s)}" width="${f(7.6 * s)}" height="${f(10 * s)}" rx="${f(1.4 * s)}" fill="var(--hearth)"/>
        <path d="M${f(x)} ${f(ly + 2 * s)}v${f(10 * s)}M${f(x - 3.8 * s)} ${f(ly + 7 * s)}h${f(7.6 * s)}" stroke="var(--bark)" stroke-width="${f(0.6 * s)}"/>`;
}

/** A waymarker of stacked stones with a lantern on top. */
export function cairn([x, y]: [number, number], s: number): string {
    const stones = [
        [0, 0, 13, 6],
        [-1.5, -9.5, 10, 4.6],
        [1, -17, 7.4, 3.8],
        [-0.5, -23, 5, 3],
    ]
        .map(
            ([dx, dy, rx, ry]) =>
                `<ellipse cx="${f(x + dx * s)}" cy="${f(y + dy * s - ry * s)}" rx="${f(rx * s)}" ry="${f(ry * s)}" fill="url(#rock)"/><ellipse class="frost" cx="${f(x + (dx - 1) * s)}" cy="${f(y + dy * s - ry * s * 1.7)}" rx="${f(rx * 0.6 * s)}" ry="${f(ry * 0.3 * s)}" fill="url(#snowFace)" opacity=".8"/>`,
        )
        .join("");
    return `<g>${shadow(x + 8 * s, y, 22 * s)}${stones}${glow(x, y - 33 * s, 34 * s)}<rect class="lantern" x="${f(x - 3 * s)}" y="${f(y - 37 * s)}" width="${f(6 * s)}" height="${f(7.5 * s)}" rx="${f(1 * s)}" fill="var(--hearth)"/><path d="M${f(x - 4 * s)} ${f(y - 37 * s)}h${f(8 * s)}l${f(-1.6 * s)} ${f(-2.6 * s)}h${f(-4.8 * s)}Z" fill="var(--bark)"/></g>`;
}

/** Puts the props in panes at the depth of what they stand on, so parallax and the walk move them with it. */
export function place(wood: Element, props: { mid?: string; floor?: string; near?: string }) {
    const pane = (d: number, body = "") =>
        body &&
        `<div class="layer props" style="--d:${d}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${body}</svg></div>`;
    wood.querySelector(".midwood")?.insertAdjacentHTML("afterend", pane(0.2, props.mid));
    wood.querySelector(".floor.glow")?.insertAdjacentHTML("afterend", pane(0.35, props.floor));
    [...wood.querySelectorAll(".near")].pop()?.insertAdjacentHTML("afterend", pane(0.6, props.near));
}
