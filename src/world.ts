// Account props in wood.ts's 1600×1000 viewBox, painted with its pigments and placed relative to the cottage.
import type { Composition } from "./wood";

const W = 1600;
const H = 1000;
const HORIZON = 600;
const f = (n: number) => Math.round(n * 10) / 10;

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

export function woodpile([x, y]: [number, number], s: number, n = 4, lit = 1): string {
    let ends = "";
    let rings = "";
    for (let row = 0; row < 3; row++)
        for (let k = 0; k < n - row; k++) {
            const cx = x + (k - (n - row - 1) / 2) * 6.4 * s;
            const cy = y - 3.2 * s - row * 5.6 * s;
            ends += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(3 * s)}"/>`;
            // A year ring and one split, turned a little further on each log.
            const a = k * 2.1 + row;
            rings += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(1.5 * s)}"/><path d="M${f(cx)} ${f(cy)}l${f(Math.cos(a) * 2.6 * s)} ${f(Math.sin(a) * 2.6 * s)}"/>`;
        }
    const w = n * 3.4 * s;
    return `<g>${shadow(x, y + s, w * 1.05, lit)}<path d="M${f(x - w * 0.8)} ${f(y)}h${f(w * 1.6)}L${f(x + w * 0.4)} ${f(y - 14 * s)}h${f(w * -0.8)}Z" fill="var(--shadow-scene)"/><g style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 30%)" stroke="var(--bark)" stroke-width="${f(0.6 * s)}">${ends}</g>
        <g fill="none" stroke="var(--shadow-scene)" stroke-width="${f(0.45 * s)}" opacity=".35">${rings}</g><ellipse cx="${f(x + w)}" cy="${f(y - 6 * s)}" rx="${f(w * 1.7)}" ry="${f(12 * s)}" fill="url(#hearthSoft)"/>
        <path d="M${f(x - w)} ${f(y - 15 * s)}Q${f(x + lit * 2 * s)} ${f(y - 19.5 * s)} ${f(x + w)} ${f(y - 15 * s)}Q${f(x + w)} ${f(y - 12.6 * s)} ${f(x + w * 0.7)} ${f(y - 13.2 * s)}Q${f(x + w * 0.3)} ${f(y - 15 * s)} ${f(x)} ${f(y - 13.4 * s)}Q${f(x - w * 0.4)} ${f(y - 12.4 * s)} ${f(x - w * 0.7)} ${f(y - 13.8 * s)}Q${f(x - w)} ${f(y - 13 * s)} ${f(x - w)} ${f(y - 15 * s)}Z" fill="var(--snow)" class="frost"/></g>`;
}

export function bench([x, y]: [number, number], s: number, lit = 1): string {
    return `<g>${shadow(x, y + s, 16 * s, lit)}<path d="M${f(x - 13 * s)} ${f(y - 7 * s)}h${f(26 * s)}v${f(2 * s)}h${f(-26 * s)}Z M${f(x - 11 * s)} ${f(y - 5 * s)}h${f(1.8 * s)}v${f(5 * s)}h${f(-1.8 * s)}Z M${f(x + 9.2 * s)} ${f(y - 5 * s)}h${f(1.8 * s)}v${f(5 * s)}h${f(-1.8 * s)}Z" fill="var(--bark)"/>
        <path d="M${f(x - 12.5 * s)} ${f(y - 6.8 * s)}h${f(25 * s)}" stroke="var(--bark-rim)" stroke-width="${f(0.55 * s)}" opacity=".35"/>
        <path class="frost" d="M${f(x - 12.6 * s)} ${f(y - 6.7 * s)}Q${f(x - 12 * s)} ${f(y - 9.4 * s)} ${f(x - 6 * s)} ${f(y - 9.2 * s)}Q${f(x + 1.6 * s)} ${f(y - 9 * s)} ${f(x + 3 * s)} ${f(y - 6.9 * s)}Q${f(x - 5 * s)} ${f(y - 5.6 * s)} ${f(x - 12.6 * s)} ${f(y - 6.7 * s)}Z" fill="var(--snow)"/>
        <ellipse cx="${f(x + 7 * s)}" cy="${f(y)}" rx="${f(26 * s)}" ry="${f(6 * s)}" fill="url(#lamp)" fill-opacity=".6"/><ellipse cx="${f(x)}" cy="${f(y - 7.6 * s)}" rx="${f(12 * s)}" ry="${f(1.6 * s)}" fill="url(#lamp)"/>${glow(x + 7 * s, y - 10 * s, 20 * s)}<rect class="lantern" x="${f(x + 5 * s)}" y="${f(y - 12.5 * s)}" width="${f(4 * s)}" height="${f(5.5 * s)}" rx="${f(0.8 * s)}" fill="url(#hearthCore)"/></g>`;
}

// Puts props in a pane at the depth of the cottage they stand by, so parallax and the walk move them together.
export function place(wood: Element, props: string) {
    wood.querySelector(".midwood")?.insertAdjacentHTML(
        "afterend",
        `<div class="layer props" style="--d:0.2"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${props}</svg></div>`,
    );
}
