// What each lantern lights: a pool on the ground, the sides of things that face it, and the short shadows they cast.
import { f, type Point } from "./shapes";
import { backed, type Box } from "./surfaces";

/** A flame at x, y above the ground at `foot`; its light is gone at `reach`. */
export interface Light {
    id: string;
    x: number;
    y: number;
    foot: number;
    reach: number;
    /** Stands in the cottage's own light, which lies on the ground there already. */
    doorstep?: boolean;
}
/** Something a lantern can light: its silhouette, drawn in place, and its half-width where it stands. */
export interface Piece {
    at: Point;
    half: number;
    /** Path data, or the id of a path already drawn in place with an inherited fill. */
    d: string;
    /** Broad enough to throw a shadow of its own. */
    solid?: boolean;
}

// Close to an inverse square, eased to nothing at the rim so no pool has an outline.
const FALL = [1, 0.78, 0.53, 0.34, 0.2, 0.1, 0.035, 0];
export const lightDefs = (lights: Light[]): string =>
    `<radialGradient id="lamp">${FALL.map((a, i) => `<stop offset="${f((i / 7) * 100) / 100}" stop-color="var(--lamplight)" stop-opacity="${a}"/>`).join("")}</radialGradient>` +
    lights
        .map(
            ({ id, x, y, foot, reach }) =>
                `<radialGradient id="${id}" href="#lamp" gradientUnits="userSpaceOnUse" cx="${f(x)}" cy="${f(y * 0.6 + foot * 0.4)}" r="${f(reach)}"/>`,
        )
        .join("");

const SHOWS = 0.74;
/** The stretch of floor the lanterns stand on, for a backing no wider than their light. */
export const LAMPLIT: Box = [160, 660, 1240, 340];
// The floor lies almost edge-on, so a step toward the viewer counts for more than one across.
const away = ({ x, foot, reach }: Light, [px, py]: Point) => Math.hypot(px - x, (py - foot) * 2.4) / reach;

/** Whether any lantern reaches this spot strongly enough to show on what stands there. */
export const lampLit = (lights: Light[], at: Point) => lights.some((light) => away(light, at) < SHOWS);

/** Lies over the ground and under the grass. */
export function pools(lights: Light[], pieces: Piece[]): string {
    const lit = lights
        .filter((light) => !light.doorstep)
        .map(
            ({ x, foot, reach }) =>
                `<ellipse cx="${f(x)}" cy="${f(foot)}" rx="${f(reach)}" ry="${f(reach * 0.3)}" fill="url(#lamp)" fill-opacity=".36"/>`,
        )
        .join("");
    const cast = lights.flatMap((light) =>
        pieces
            .filter((p) => p.solid && away(light, p.at) < 0.95)
            .map(({ at: [x, y], half }) => {
                const [dx, dy] = [x - light.x, (y - light.foot) * 2.4];
                const k = (half * 1.1) / Math.max(1, Math.hypot(dx, dy));
                return `<ellipse cx="${f(x + dx * k)}" cy="${f(y + dy * k * 0.3)}" rx="${f(half * 1.35)}" ry="${f(half * 0.26)}"/>`;
            }),
    );
    return backed(`${lit}<g fill="url(#shadowSoft)">${cast.join("")}</g>`, LAMPLIT);
}

/** The same silhouettes again, filled with the lantern's own light, so the side that faces it is the brightest. */
export const warmed = (lights: Light[], pieces: Piece[]): string =>
    lights
        .map((light) => {
            const near = pieces.filter((p) => away(light, p.at) < SHOWS);
            const drawn = near.filter((p) => p.d.startsWith("#")).map((p) => `<use href="${p.d}"/>`);
            const d = near.filter((p) => !p.d.startsWith("#")).map((p) => p.d);
            return near.length
                ? `<g fill="url(#${light.id})" fill-opacity=".48">${drawn.join("")}<path d="${d.join("")}"/></g>`
                : "";
        })
        .join("");
