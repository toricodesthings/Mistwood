// Account props in wood.ts's 1600×1000 viewBox, painted with its pigments and placed relative to the cottage and path.
import type { Composition } from "./wood";

const W = 1600;
const H = 1000;
const HORIZON = 600;
const f = (n: number) => Math.round(n * 10) / 10;

function pathAt(c: Composition, t: number): [x: number, y: number, half: number] {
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
const shadow = (x: number, y: number, rx: number, lit = 1) =>
    `<ellipse cx="${f(x - lit * rx * 0.45)}" cy="${f(y)}" rx="${f(rx * 1.15)}" ry="${f(rx * 0.17)}" fill="url(#shadowSoft)"/>` +
    `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx * 0.65)}" ry="${f(rx * 0.11)}" fill="url(#contactAO)"/>`;

function lantern([x, y]: [number, number], s: number, lit = 1): string {
    const top = y - 46 * s;
    return `<g>${shadow(x, y, 12 * s, lit)}<ellipse class="hearth-glow" cx="${f(x)}" cy="${f(y + 2 * s)}" rx="${f(34 * s)}" ry="${f(7 * s)}" fill="url(#hearthGlow)"/>
        ${glow(x, top + 5 * s, 32 * s)}
        <path d="M${f(x - 1.4 * s)} ${f(y)}V${f(top)}h${f(2.8 * s)}V${f(y)}Z" fill="var(--bark)"/>
        <path d="M${f(x - 5 * s)} ${f(top)}h${f(10 * s)}l${f(-2 * s)} ${f(-3.5 * s)}h${f(-6 * s)}Z" fill="var(--bark)"/>
        <rect class="lantern" x="${f(x - 3.6 * s)}" y="${f(top + 0.5 * s)}" width="${f(7.2 * s)}" height="${f(9 * s)}" rx="${f(1.2 * s)}" fill="url(#hearthCore)"/>
        <path d="M${f(x)} ${f(top + 0.5 * s)}v${f(9 * s)}" stroke="var(--bark)" stroke-width="${f(0.7 * s)}"/>
        <ellipse class="frost" cx="${f(x + lit * 0.8 * s)}" cy="${f(top - 3.6 * s)}" rx="${f(3.6 * s)}" ry="${f(1.1 * s)}" fill="var(--snow)"/></g>`;
}

export function pathLanterns(c: Composition, ts: number[], s0: number): string {
    const lit = (c.moon?.x ?? 1180) > W / 2 ? 1 : -1;
    return ts
        .map((t, i) => {
            const [x, y, half] = pathAt(c, t);
            const s = s0 * (1 + 3 * t);
            return lantern([x + (i % 2 ? 1 : -1) * (half + 16 * s), y], s, lit);
        })
        .join("");
}

export function woodpile([x, y]: [number, number], s: number, n = 4, lit = 1): string {
    let ends = "";
    let rings = "";
    for (let row = 0; row < 3; row++)
        for (let k = 0; k < n - row; k++) {
            const cx = x + (k - (n - row - 1) / 2) * 6.4 * s;
            const cy = y - 3.2 * s - row * 5.6 * s;
            ends += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(3 * s)}"/>`;
            rings += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(1.2 * s)}"/>`;
        }
    const w = n * 3.4 * s;
    return `<g>${shadow(x, y + s, w * 1.05, lit)}<g style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 30%)" stroke="var(--bark)" stroke-width="${f(0.6 * s)}">${ends}</g>
        <g fill="none" stroke="var(--shadow-scene)" stroke-width="${f(0.45 * s)}" opacity=".35">${rings}</g>
        <path d="M${f(x - w)} ${f(y - 15 * s)}Q${f(x + lit * 2 * s)} ${f(y - 19.5 * s)} ${f(x + w)} ${f(y - 15 * s)}Q${f(x)} ${f(y - 14 * s)} ${f(x - w)} ${f(y - 15 * s)}Z" fill="var(--snow)" class="frost"/></g>`;
}

export function bench([x, y]: [number, number], s: number, lit = 1): string {
    return `<g>${shadow(x, y + s, 16 * s, lit)}<path d="M${f(x - 13 * s)} ${f(y - 7 * s)}h${f(26 * s)}v${f(2 * s)}h${f(-26 * s)}Z M${f(x - 11 * s)} ${f(y - 5 * s)}h${f(1.8 * s)}v${f(5 * s)}h${f(-1.8 * s)}Z M${f(x + 9.2 * s)} ${f(y - 5 * s)}h${f(1.8 * s)}v${f(5 * s)}h${f(-1.8 * s)}Z" fill="var(--bark)"/>
        <path d="M${f(x - 12.5 * s)} ${f(y - 6.8 * s)}h${f(25 * s)}" stroke="var(--bark-rim)" stroke-width="${f(0.55 * s)}" opacity=".35"/>
        <ellipse class="frost" cx="${f(x - 3 * s)}" cy="${f(y - 7.3 * s)}" rx="${f(8 * s)}" ry="${f(0.9 * s)}" fill="var(--snow)"/>
        ${glow(x + 7 * s, y - 10 * s, 20 * s)}<rect class="lantern" x="${f(x + 5 * s)}" y="${f(y - 12.5 * s)}" width="${f(4 * s)}" height="${f(5.5 * s)}" rx="${f(0.8 * s)}" fill="url(#hearthCore)"/></g>`;
}

// Puts props in panes at the depth of what they stand on, so parallax and the walk move them together.
export function place(wood: Element, props: { mid?: string; floor?: string; near?: string }) {
    const pane = (d: number, body = "") =>
        body &&
        `<div class="layer props" style="--d:${d}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${body}</svg></div>`;
    wood.querySelector(".midwood")?.insertAdjacentHTML("afterend", pane(0.2, props.mid));
    wood.querySelector(".floor.glow")?.insertAdjacentHTML("afterend", pane(0.35, props.floor));
    [...wood.querySelectorAll(".near")].pop()?.insertAdjacentHTML("afterend", pane(0.6, props.near));
}
