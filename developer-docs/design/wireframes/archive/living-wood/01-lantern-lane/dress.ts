import { crown, cushions, dress, glints, hung, ivy, lamp, lane, overgrown, plant, put, rng, steps, symbolsFor, vines, type Plant } from "../pieces";
import { use } from "/src/shapes";

const r = rng(41);

// The way in: two young trees bent together over the path, crowns grown into one, a lantern where they meet.
const [gx, gy] = [lane(0.44).x, lane(0.44).y];
const arch =
    put(
        `<ellipse cx="0" cy="2" rx="80" ry="13" fill="url(#hearthGlow)"/><path d="M-73 3Q-60 -40 -66 -84Q-60 -132 6 -150Q-46 -122 -52 -80Q-50 -38 -47 3ZM73 3Q60 -40 66 -84Q60 -132 -6 -150Q46 -122 52 -80Q50 -38 47 3Z" style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 24%)"/>`,
        gx, gy, 1.1, false, 1.3,
    ) +
    crown(0, gx - 60, gy - 148, 0.74, 0.38) + crown(0, gx + 60, gy - 147, -0.74, 0.38) + crown(1, gx, gy - 168, 0.9, 0.4) +
    vines(r, [[gx - 96, gy - 134, 54], [gx + 46, gy - 134, 34], [gx + 98, gy - 134, 64]], 9) +
    put(hung(26), gx, gy - 152, 1.35);

const green: Plant[] = [
    ["bush", 205, 716, 1], ["bush", 1090, 720, 0.9], ["bush", 1420, 716, 1.2],
    ["fern", 246, 790, 1.2], ["fern", 520, 792, 1.2], ["fern", 216, 850, 1.5], ["fern", 374, 822, 1.2], ["fern", 392, 962, 2], ["fern", 880, 962, 2],
    ["fern", 1060, 800, 1.2], ["fern", 1180, 930, 1.9], ["bush", 262, 975, 2], ["bush", 1010, 985, 2],
    ["shrooms", 1010, 880, 1.4], ["shrooms", 232, 905, 1.6], ["shrooms", 1330, 925, 1.7],
];

export default (html: string) =>
    dress(html, {
        defs: symbolsFor(r, [0, -0.18]),
        mid: use("elder0", 212, 672, 1.75, 1.75) + use("elder1", 468, 676, 1.5, 1.5) + use("elder1", 1085, 690, -1.8, 1.8) + use("elder0", 1400, 688, 2, 1.9),
        floorBack:
            steps(r, [0.13, 0.22, 0.32, 0.43, 0.55, 0.68, 0.83]) +
            overgrown(r, [[0.2, 0.75], [0.3, -0.7], [0.42, 0.7], [0.5, -0.65], [0.62, 0.55], [0.7, -0.72], [0.82, 0.62], [0.9, -0.3]]),
        floor:
            lamp("post", 0.25, -1, 14, 0.85) + arch + plant(green, r) +
            lamp("post", 0.72, -1, 50, 0.95) + lamp("perch", 0.72, 1, 10, 0.95) +
            glints([[1105, 868], [1160, 742, 0.8], [1240, 905], [1395, 745, 0.8], [240, 760, 0.8], [900, 890], [965, 940, 1.2]]),
        left: cushions(r, 152, 640, 320, 14) + ivy(r, 106, 120, 440, 110),
        right: cushions(r, 1470, 600, 260, 11) + ivy(r, 1500, 120, 520, 90),
        boughs: [
            vines(r, [[40, 90, 150], [96, 100, 90], [150, 80, 120]], 13),
            vines(r, [[250, 40, 90], [330, 36, 140], [372, 20, 80]], 12),
            vines(r, [[1370, 30, 120], [1440, 46, 170], [1500, 40, 90]], 13),
        ],
        canopy: crown(1, 470, 14, 1.5, 0.9) + crown(0, 590, 26, 1.6, 0.95) + crown(0, 850, 20, -1.6, 0.95) + crown(1, 970, 12, -1.4, 0.8) + vines(r, [[520, 50, 70], [596, 50, 110], [860, 44, 80], [952, 44, 110]], 12),
    });
