import { crown, cushions, dress, glints, ivy, lamp, overgrown, plant, rng, steps, symbolsFor, vines, type Plant } from "../pieces";
import { use } from "/src/shapes";

const r = rng(127);

// The wood's keepers: stone hares so old that moss has made them hoods. They only watch the water.
const STONE = `style="fill:color-mix(in oklab, var(--floor), var(--bark-rim) 26%)"`;
const hare = `<ellipse cx="-5" cy="1" rx="24" ry="4.5" fill="url(#shadowSoft)"/><ellipse cx="0" cy="1" rx="18" ry="3.4" fill="url(#contactAO)"/><path d="M-7 -40Q-15 -62 -9 -72Q-2 -66 -1 -44ZM3 -43Q3 -66 12 -71Q16 -60 8 -39Z" ${STONE}/><path d="M-17 1Q-22 -20 -10 -29Q-14 -44 1 -46Q15 -44 12 -29Q21 -18 17 1Q0 5 -17 1Z" ${STONE}/><path d="M-17 1Q-22 -20 -10 -29Q-14 -44 1 -46Q15 -44 12 -29Q21 -18 17 1Q0 5 -17 1Z" fill="url(#rock)" opacity=".5"/><path d="M3 -45.5Q14 -43 11.4 -29Q20 -18 16.4 -1Q15 -17 7.6 -27Q11 -38 3 -45.5Z" fill="var(--bark-rim)" opacity=".3"/><path d="M-12 -35Q-12 -46 1 -47.4Q14 -46 12.6 -36Q9 -41 5 -37.6Q1 -42 -4 -38Q-8 -41 -12 -35ZM-9.6 -71Q-3 -66 -2.4 -54Q-6 -58 -9 -56Q-12 -64 -9.6 -71ZM-18.6 -12Q-18 -24 -10 -28Q-10 -20 -13 -18Q-14 -12 -18.6 -12Z" fill="var(--moss)"/><path d="M-7.4 -31Q-4.8 -27.6 -2.2 -31M3.6 -31Q6.2 -27.6 8.8 -31M-0.4 -26.4L1.8 -26.4" stroke="var(--shadow-scene)" stroke-width="1.7" fill="none"/><path d="M-6 -4Q-7 -13 0 -14Q7 -13 6 -4" stroke="var(--shadow-scene)" stroke-width="1" fill="none" opacity=".45"/>`;
// Leaf boats, each with a small flame, and what the water gives back.
const boat = `<ellipse cx="0" cy="4" rx="32" ry="8" fill="url(#hearthGlow)"/><ellipse cx="0" cy="13" rx="3" ry="8" fill="var(--hearth)" opacity=".3"/><circle cx="0" cy="-6" r="24" fill="url(#hearthGlow)"/><path d="M-12 0Q0 8 13 -2Q5 1 0 1Q-6 1 -12 0Z" fill="var(--moss)"/><path d="M-4.6 1L-4 -10Q0 -12 4 -10L4.6 1Q0 2.6 -4.6 1Z" fill="url(#hearthCore)"/>`;
const pads = (list: [number, number, number][]) =>
    `<path d="${list.map(([x, y, s]) => `M${x} ${y}L${x + 11 * s} ${y - 2 * s}Q${x + 14 * s} ${y + 4 * s} ${x} ${y + 4.6 * s}Q${x - 14 * s} ${y + 4 * s} ${x - 13 * s} ${y - 0.6 * s}Q${x - 9 * s} ${y - 5 * s} ${x + 5 * s} ${y - 4 * s}Z`).join("")}" style="fill:color-mix(in oklab, var(--moss), var(--grass-lit) 18%)"/>`;

const bank: Plant[] = [
    ["lily", 1016, 800, 1.3], ["lily", 1040, 772, 1], ["lily", 1062, 846, 1.6], ["lily", 1096, 870, 1.7], ["lily", 1036, 872, 1.5],
    ["lily", 1428, 868, 1.6], ["lily", 1346, 906, 1.3], ["lily", 1176, 760, 0.8], ["lily", 1200, 756, 0.7],
    ["lily", 262, 800, 1.3], ["lily", 236, 830, 1.5], ["lily", 288, 850, 1.7], ["lily", 246, 900, 2.1], ["lily", 296, 930, 2.2],
    ["lily", 250, 742, 0.8], ["lily", 272, 730, 0.7], ["lily", 872, 940, 2.1], ["lily", 926, 960, 2.3], ["lily", 838, 906, 1.6],
    ["shrooms", 1150, 900, 1.8], ["shrooms", 352, 966, 2], ["shrooms", 484, 742, 0.9], ["shrooms", 980, 916, 1.6], ["shrooms", 1300, 940, 2],
    ["bush", 200, 716, 1.1], ["bush", 470, 704, 0.8], ["bush", 1084, 716, 0.9], ["bush", 1428, 720, 1.2], ["bush", 1010, 992, 2],
    ["fern", 222, 868, 1.6], ["fern", 1176, 770, 0.8], ["fern", 1240, 928, 1.7], ["fern", 520, 790, 1.2], ["fern", 400, 992, 2],
];

export default (html: string) =>
    dress(html, {
        defs: symbolsFor(r, [0.05, -0.1], { hare, boat }),
        mid: use("elder0", 208, 672, 1.8, 1.8) + use("elder1", 470, 676, 1.6, 1.6) + use("elder0", 1080, 690, -1.7, 1.7) + use("elder1", 1405, 690, 2.1, 2.1),
        floorBack:
            pads([[1110, 806, 1.2], [1146, 822, 1.4], [1092, 822, 1], [1330, 846, 1.4], [1180, 842, 1.2]]) +
            use("boat", 1172, 806, 1, 1) + use("boat", 1272, 826, 1.25, 1.25) + use("boat", 1236, 790, 0.7, 0.7) +
            steps(r, [0.12, 0.2, 0.3, 0.42, 0.56, 0.72, 0.88]) +
            overgrown(r, [[0.18, 0.7], [0.28, -0.7], [0.4, 0.66], [0.5, -0.66], [0.64, 0.6], [0.72, -0.72], [0.86, 0.6], [0.92, -0.4]]),
        floor:
            use("hare", 1262, 768, 0.95, 0.95) + use("hare", 1316, 772, -0.7, 0.7) + lamp("post", 0.16, 1, 14, 0.9) + use("perch", 1130, 764, 1, 1) +
            plant(bank, r) + lamp("perch", 0.4, -1, 14, 1.1) + use("hare", 1392, 872, -1.25, 1.25) + lamp("perch", 0.74, 1, 8, 0.95) +
            glints([[1210, 880], [300, 770, 0.8], [1360, 748, 0.8], [905, 900], [430, 720, 0.8]]),
        left: cushions(r, 152, 620, 320, 14) + ivy(r, 106, 120, 500, 90),
        right: cushions(r, 1470, 580, 260, 11) + ivy(r, 1506, 120, 500, 90),
        boughs: [vines(r, [[50, 90, 130], [150, 80, 110]], 13), vines(r, [[260, 36, 110], [350, 30, 130]], 12), vines(r, [[1380, 30, 110], [1450, 46, 150]], 13)],
        canopy: crown(0, 570, 20, 1.7, 0.95) + crown(1, 680, 6, 1.4, 0.8) + crown(0, 890, 18, -1.7, 0.95) + vines(r, [[560, 44, 80], [632, 44, 110], [850, 40, 70], [930, 40, 110]], 12),
    });
