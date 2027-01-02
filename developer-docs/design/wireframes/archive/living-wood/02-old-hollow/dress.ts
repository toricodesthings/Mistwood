import { beard, crown, cushions, dress, glints, hung, ivy, lamp, overgrown, plant, put, rng, symbolsFor, vines, type Plant } from "../pieces";
import { use } from "/src/shapes";

const r = rng(83);

// Someone small lives in the old trunk: a round-topped door, two windows and a mushroom porch.
const pane = (x: number, y: number, rad: number) =>
    `<circle cx="${x}" cy="${y}" r="${rad * 5}" fill="url(#hearthGlow)"/><circle cx="${x}" cy="${y}" r="${rad + 3.4}" fill="var(--bark)"/><circle cx="${x}" cy="${y}" r="${rad}" fill="url(#hearthCore)"/><path d="M${x} ${y - rad}L${x} ${y + rad}M${x - rad} ${y}L${x + rad} ${y}" stroke="var(--bark)" stroke-width="2"/><path d="M${x - rad - 7} ${y + rad + 3}Q${x} ${y + rad + 9} ${x + rad + 7} ${y + rad + 3}Q${x + rad} ${y + rad - 3} ${x} ${y + rad + 1}Q${x - rad} ${y + rad - 3} ${x - rad - 7} ${y + rad + 3}Z" fill="var(--moss)"/>`;
const door = `<ellipse cx="0" cy="4" rx="110" ry="24" fill="url(#hearthGlow)"/><circle cx="0" cy="-34" r="86" fill="url(#hearthGlow)"/><path d="M-29 4L-29 -42Q-27 -76 0 -78Q27 -76 29 -42L29 4Z" ${`style="fill:color-mix(in oklab, var(--bark), var(--bark-rim) 26%)"`}/><path d="M-22 4L-22 -42Q-20 -69 0 -70Q20 -69 22 -42L22 4Z" ${`style="fill:color-mix(in oklab, var(--bark), var(--hearth) 20%)"`}/><path d="M-8 3L-8 -67M8 3L8 -67" stroke="var(--shadow-scene)" stroke-width="1.2" opacity=".5"/><circle cx="0" cy="-48" r="9" fill="var(--bark)"/><circle cx="0" cy="-48" r="6.8" fill="url(#hearthCore)"/><path d="M0 -55L0 -41M-7 -48L7 -48" stroke="var(--bark)" stroke-width="1.4"/><circle cx="14" cy="-28" r="2.2" fill="var(--hearth)"/><path d="M-40 -66Q-34 -92 0 -96Q34 -92 40 -66Q20 -80 0 -80Q-20 -80 -40 -66Z" fill="var(--moss)"/><path d="M-33 -78Q-20 -93 0 -95Q18 -93 30 -83Q0 -92 -33 -78Z" fill="var(--grass-lit)" opacity=".5"/><path d="M-38 12Q-34 3 0 3Q34 3 38 12Q0 18 -38 12Z" fill="url(#rock)"/>`;

const green: Plant[] = [
    ["bush", 215, 712, 1.1], ["bush", 455, 708, 0.9], ["bush", 1075, 716, 1.1], ["bush", 1190, 730, 0.8], ["bush", 1425, 716, 1.3],
    ["fern", 238, 770, 1.1], ["fern", 505, 770, 1.1], ["fern", 228, 838, 1.6], ["fern", 300, 900, 1.9], ["fern", 1050, 800, 1.3],
    ["fern", 900, 950, 2], ["fern", 1140, 930, 2], ["fern", 1390, 930, 2], ["bush", 372, 990, 2], ["bush", 985, 990, 2.1],
    ["shrooms", 226, 930, 2], ["shrooms", 1010, 872, 1.4], ["shrooms", 842, 900, 1.5], ["shrooms", 470, 748, 0.9], ["shrooms", 1290, 930, 1.6],
];

export default (html: string) =>
    dress(html, {
        defs: symbolsFor(r, [0.1, -0.12]),
        mid: use("elder0", 205, 674, 2.1, 2.1) + use("elder1", 455, 680, 2, 2) + use("elder1", 1060, 694, -2.3, 2.3) + use("elder0", 1235, 676, 1.5, 1.5) + use("elder0", 1420, 692, -2.4, 2.3),
        floorBack: overgrown(r, [[0.14, 0.6], [0.24, -0.6], [0.34, 0.6], [0.44, -0.7], [0.52, 0.2], [0.6, -0.55], [0.66, 0.6], [0.78, -0.72], [0.8, 0.2], [0.9, 0.68], [0.95, -0.25]]),
        floor: lamp("post", 0.16, 1, 14, 0.9) + plant(green, r) + lamp("post", 0.42, -1, 22) + lamp("perch", 0.78, 1, 8, 0.95) + glints([[1110, 860], [1240, 745, 0.8], [300, 820], [930, 900], [1180, 890, 1.1]]),
        left: cushions(r, 152, 560, 300, 13) + ivy(r, 84, 110, 400, 80) + put(pane(0, 0, 12), 124, 700) + put(door, 118, 924, 1.3),
        right: cushions(r, 1470, 560, 260, 11) + ivy(r, 1512, 120, 460, 90) + put(pane(0, 0, 11), 1478, 690) + put(pane(0, 0, 8), 1500, 800),
        canopy:
            beard(r, 420, 50, 130, 110) + beard(r, 800, 40, 110, 70) + crown(1, 420, 16, 1.5, 0.9) + crown(0, 530, 40, 1.9, 1) + crown(1, 680, 22, -1.7, 0.95) + crown(0, 840, 30, -1.9, 1) + crown(1, 990, 28, 1.6, 0.9) +
            vines(r, [[584, 60, 90], [700, 50, 60], [930, 44, 100], [1010, 50, 60]], 12) + put(hung(42), 648, 50, 1.5) + put(hung(30), 896, 50, 1.4),
        boughs: [
            vines(r, [[30, 90, 170], [140, 90, 130], [190, 60, 90]], 13),
            vines(r, [[236, 30, 130], [380, 20, 110], [418, 0, 80]], 12) + put(hung(86), 312, 34, 1.6),
            vines(r, [[1346, 10, 100], [1500, 40, 130]], 13) + put(hung(96), 1404, 40, 1.6),
        ],
    });
