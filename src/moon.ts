import { f, fade } from "./shapes";

// The night's moon, drawn round 0,0 at the radius its seas and craters are measured in.
const R = 34;

/** The near side's seas where they really lie, north up: x, y, half-width, half-height, strength. */
const SEAS: [number, number, number, number, number][] = [
    [-11, -14, 9.5, 8.5, 1],
    [-22, -1, 7, 13, 0.75],
    [6.5, -13, 6.5, 6, 0.95],
    [13, -4, 7.5, 6, 1],
    [24.5, -11, 3.2, 4.2, 0.95],
    [20.5, 6, 4.2, 6.5, 0.8],
    [12.5, 9, 3.4, 3.4, 0.7],
    [-6, 12, 7.5, 5, 0.7],
    [-18, 14, 3.6, 3.6, 0.85],
    [-2, -25.5, 13, 1.6, 0.5],
    [-1, -4, 4, 3, 0.5],
];
/** Young craters, pale where the seas round them are dark: x, y, radius, strength. */
const SPLASHES: [number, number, number, number][] = [
    [-5, 23, 5.5, 0.9],
    [-10, -3, 4, 0.8],
    [-19.5, -4, 2.6, 0.6],
    [-23.5, -12, 1.8, 0.7],
];
/** The longest streaks thrown out of the great southern crater, by where each ends. */
const RAYS: [number, number][] = [
    [-20, 8],
    [-7, 4],
    [9, 2],
    [20, 15],
    [7, 31],
];
/** Craters close to the shaded limb, where low light still picks out a wall: x, y, radius. */
const PITS: [number, number, number][] = [
    [8, 19, 1.9],
    [10.5, 22.5, 1.1],
    [18.5, 20, 1.5],
    [2, 28, 1.2],
    [27, 3, 0.9],
];
/** Light through the damp air under the moon: how far each soft shaft leans, its half-width at the foot, its strength. */
const SHAFTS: [number, number, number][] = [
    [-270, 30, 0.8],
    [-150, 16, 0.6],
    [-62, 34, 1],
    [58, 14, 0.6],
    [164, 32, 0.9],
];
/** Thin mist the light catches on: x, y, half-width, half-height, strength. */
const MIST: [number, number, number, number, number][] = [
    [-52, 30, 200, 36, 0.34],
    [96, 70, 230, 46, 0.26],
    [36, -44, 150, 26, 0.2],
];

const ellipse = ([x, y, rx, ry, o]: [number, number, number, number, number]) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" opacity="${o}"/>`;

export const moonDefs = `
    <radialGradient id="moonAir">${fade("moonlight", (t) => 0.34 * (1 - t) ** 3)}</radialGradient>
    <radialGradient id="moonShaft" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="370">${fade("moonlight", (t) => 0.24 * (1 - t) ** 1.5 * Math.min(1, t * 9))}</radialGradient>
    <radialGradient id="moonMist">${fade("moonlight", (t) => 0.3 * (1 - t) ** 2)}</radialGradient>
    <radialGradient id="moonDisc" cx=".4" cy=".38" r=".66"><stop offset="0" stop-color="var(--moon)"/><stop offset=".6" style="stop-color:color-mix(in oklab, var(--moon), var(--moonlight) 25%)"/><stop offset="1" style="stop-color:color-mix(in oklab, var(--moonlight), var(--sky-low) 14%)"/></radialGradient>
    <radialGradient id="moonLimb" cx=".36" cy=".33" r=".72"><stop offset=".6" stop-color="var(--sky-mid)" stop-opacity="0"/><stop offset=".8" stop-color="var(--sky-mid)" stop-opacity=".16"/><stop offset=".93" stop-color="var(--sky-mid)" stop-opacity=".52"/><stop offset="1" stop-color="var(--sky-mid)" stop-opacity=".7"/></radialGradient>
    <radialGradient id="moonSplash"><stop offset="0" stop-color="var(--moon)"/><stop offset=".25" stop-color="var(--moon)" stop-opacity=".55"/><stop offset="1" stop-color="var(--moon)" stop-opacity="0"/></radialGradient>
    <clipPath id="moonClip"><circle r="${R}"/></clipPath>
    <filter id="moonSeas" filterUnits="userSpaceOnUse" x="-40" y="-40" width="80" height="80"><feTurbulence type="fractalNoise" baseFrequency=".085" numOctaves="4" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="13" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".6"/></filter>
    <filter id="moonDust" filterUnits="userSpaceOnUse" x="-40" y="-40" width="80" height="80"><feTurbulence type="fractalNoise" baseFrequency=".16" numOctaves="4" seed="3"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.5 0 0 0 -.62"/><feComposite in="SourceGraphic" operator="in"/></filter>
    <filter id="moonFeather" filterUnits="userSpaceOnUse" x="-330" y="-30" width="640" height="400"><feGaussianBlur stdDeviation="12"/></filter>
    <filter id="moonSoft" filterUnits="userSpaceOnUse" x="-40" y="-40" width="80" height="80"><feGaussianBlur stdDeviation=".3"/></filter>`;

export const moonAt = (x: number, y: number, glow: string): string => {
    const shafts = SHAFTS.map(
        ([lean, half, o]) =>
            `<path d="M-9 0L9 0L${f((lean + half) * 1.12)} 370L${f((lean - half) * 1.12)} 370Z" opacity="${o}"/>`,
    ).join("");
    const rays = RAYS.map(([rx, ry]) => `M-5 23L${rx} ${ry}`).join("");
    const pits = PITS.map(
        ([px, py, r]) =>
            `<circle cx="${px}" cy="${py}" r="${r}" style="fill:var(--sky-low)" opacity=".22"/><circle cx="${f(px + r * 0.3)}" cy="${f(py + r * 0.35)}" r="${f(r * 0.8)}" fill="var(--moon)" opacity=".3"/>`,
    ).join("");
    const splashes = SPLASHES.map(
        ([sx, sy, r, o]) => `<circle cx="${sx}" cy="${sy}" r="${r}" fill="url(#moonSplash)" opacity="${o}"/>`,
    ).join("");
    return `<g class="moon" transform="translate(${x} ${y})">${glow}
        <g fill="url(#moonShaft)" filter="url(#moonFeather)">${shafts}</g>
        <circle r="150" fill="url(#moonAir)"/>
        <g filter="url(#moonSoft)"><g clip-path="url(#moonClip)"><circle r="${R}" fill="url(#moonDisc)"/>
            <g filter="url(#moonSeas)" style="fill:color-mix(in oklab, var(--sky-low), var(--moonlight) 28%)" opacity=".46">${SEAS.map(ellipse).join("")}</g>
            <circle r="${R}" fill="var(--sky-low)" filter="url(#moonDust)" opacity=".24"/>
            <path d="${rays}" stroke="var(--moon)" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".13"/>${splashes}${pits}
            <circle r="${R}" fill="url(#moonLimb)"/></g></g>
        <g fill="url(#moonMist)">${MIST.map(ellipse).join("")}</g></g>`;
};
