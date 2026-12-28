// The midwood's trees and the meadow in front of them, placed by hand for COMPOSITION: clumps, clearings and a place to rest.
import { backed } from "./surfaces";
import { stamp, use, type Kind } from "./shapes";

type Species = Extract<Kind, "mid" | "spire" | "fir" | "snag">;
export type Tree = [species: Species, n: number, x: number, foot: number, h: number, w: number];
/** Furthest first. Each rank is a step darker than the one behind it. */
export const RANKS = ["pineRear", "pineWood", "pineNear"] as const;

export const STAND: Record<(typeof RANKS)[number], Tree[]> = {
    pineRear: [
        ["spire", 0, -1010, 662, 236, 52],
        ["mid", 2, -780, 660, 190, 66],
        ["spire", 2, -560, 664, 262, 54],
        ["snag", 1, -392, 662, 176, 80],
        ["spire", 1, -150, 660, 214, 48],
        ["mid", 5, 562, 664, 196, 66],
        ["spire", 3, 706, 650, 234, 52],
        ["snag", 0, 916, 664, 206, 92],
        ["mid", 3, 1046, 662, 226, 72],
        ["spire", 1, 1206, 660, 262, 54],
        ["mid", 6, 1366, 664, 214, 70],
    ],
    pineWood: [
        ["mid", 1, -1130, 684, 270, 96],
        ["fir", 1, -690, 686, 292, 138],
        ["mid", 4, -500, 682, 208, 74],
        ["mid", 0, -262, 684, 300, 104],
        ["mid", 7, 104, 684, 214, 76],
        ["spire", 0, 536, 686, 300, 66],
        ["mid", 4, 792, 682, 262, 92],
        ["fir", 2, 1006, 686, 300, 140],
        ["mid", 1, 1290, 684, 286, 98],
        ["spire", 2, 1452, 684, 336, 70],
        ["spire", 1, 1580, 682, 250, 62],
    ],
    pineNear: [
        ["fir", 0, -944, 704, 340, 168],
        ["spire", 3, -880, 706, 252, 60],
        ["spire", 1, -630, 704, 372, 78],
        ["fir", 3, -214, 706, 226, 124],
        ["spire", 2, 44, 704, 330, 72],
        ["fir", 1, 496, 706, 246, 126],
        ["fir", 0, 748, 706, 372, 176],
        ["spire", 0, 834, 704, 190, 48],
        ["spire", 3, 1238, 706, 384, 80],
        ["fir", 3, 1338, 704, 236, 128],
        ["mid", 0, 1500, 706, 292, 104],
    ],
};

/** How far the meadow's back edge swells above its line at x: long low rises, none of them where the cottage stands. */
export const swell = (x: number, wander: (t: number) => number): number =>
    (wander(x / 90 + 20) * 8 + wander(x / 37 + 40) * 3.5) * Math.min(1, Math.max(0, (Math.abs(x - 330) - 170) / 80));

/** Low growth along the meadow's back edge and a little on it. Between x 690 and 880 it stays bare, for the eye to rest. */
export function meadow(shapes: Record<Kind, string[]>): string {
    const lay = (
        kind: "tuft" | "stone" | "drift",
        list: [n: number, x: number, y: number, sx: number, sy?: number][],
    ) => list.map(([n, x, y, sx, sy = Math.abs(sx)]) => stamp(shapes[kind][n], x, y, sx, sy)).join("");
    const patch = (fill: string, list: [n: number, x: number, y: number, s: number][]) =>
        `<g fill="url(#${fill})" fill-opacity=".55">${list.map(([n, x, y, s]) => use(`dab${n}`, x, y, s, s)).join("")}</g>`;
    const body =
        patch("mossDab", [
            [0, 566, 712, 0.8],
            [2, 640, 752, 1],
            [1, 930, 704, 0.9],
            [3, 990, 748, 0.9],
        ]) +
        lay("drift", [
            [1, 610, 728, 0.9],
            [3, 948, 726, 1],
        ]) +
        lay("stone", [
            [2, 606, 706, 0.6],
            [4, 624, 710, 0.36],
            [1, 962, 716, 0.7],
        ]) +
        `<g fill="url(#blade)">${lay("tuft", [
            [4, 604, 677, 0.55],
            [1, 618, 678, 0.4],
            [6, 676, 677, 0.46],
            [2, 916, 682, 0.55],
            [7, 932, 683, 0.42],
            [3, 1046, 683, 0.5],
            [0, 530, 690, 0.5],
            [3, 580, 694, 0.42],
            [5, 596, 712, 0.55],
            [2, 634, 716, 0.5],
            [6, 672, 742, 0.6],
            [1, 654, 746, 0.45],
            [4, 712, 686, 0.38],
            [7, 872, 690, 0.42],
            [0, 902, 694, 0.5],
            [2, 946, 722, 0.55],
            [5, 976, 724, 0.48],
            [3, 1012, 744, 0.62],
        ])}</g>${use("bush", 548, 688, 0.55, 0.5)}${use("bush", 1018, 692, -0.62, 0.56)}${use("bush", 896, 682, 0.34, 0.3)}${use("fern", 584, 700, 0.62, 0.62)}${use("fern", 992, 712, -0.7, 0.7)}`;
    return backed(body, [480, 660, 580, 140]);
}
