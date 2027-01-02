// Draws the three logo options: node developer-docs/design/wireframes/drafts/logo/draw.mjs
import { writeFileSync } from "node:fs";
const n = (v) => +v.toFixed(1);
// Night pigments first, first light second. Mostly the scene's own (src/app.css), deepened by day to hold on parchment.
const PIGMENT = {
    frost: ["#eef3ea", "#7f9a5c"], sage: ["#a9c6b6", "#4c754b"], pine: ["#5f8a7e", "#2b5244"], deep: ["#2f4f4b", "#1d3a33"],
    core: ["#ffefc9", "#ffe2aa"], hearth: ["#f3b56c", "#e08f35"], ember: ["#d9803f", "#b9601f"], umber: ["#3a2214", "#3a2214"],
    skyt: ["#16242c", "#8fb7cb"], skyl: ["#6d8a88", "#fbe3b3"], moon: ["#f7f4e4", "#fffaf0"], far: ["#4d6a6a", "#9db594"], near: ["#132322", "#2f5140"], mist: ["#dbe7e2", "#9fb3a4"],
};
const css = (p) => {
    const set = (i) => Object.entries(PIGMENT).map(([k, v]) => `--${k}:${v[i]}`).join(";");
    // The class is per option so three marks can share a page.
    return `<style>.${p}{${set(0)}}@media (prefers-color-scheme:light){.${p}{${set(1)}}}@media (max-width:40px){.${p} .fine{display:none}}</style>`;
};
const lin = (id, [x1, y1, x2, y2], ...s) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;
const rad = (id, [cx, cy, r], ...s) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`;
const stops = (s) => s.map(([o, c, a]) => `<stop offset="${o}" style="stop-color:var(--${c})"${a === undefined ? "" : ` stop-opacity="${a}"`}/>`).join("");
const soft = (p, d = 5) => `<filter id="${p}-soft" filterUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><feGaussianBlur stdDeviation="${d}"/></filter>`;
const glow = (p) => `<filter id="${p}-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="512" height="512" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="6"/><feColorMatrix values="0 0 0 0 .84 0 0 0 0 .92 0 0 0 0 .88 0 0 0 .22 0" result="halo"/><feMerge><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
const part = (id, inner, cls = "") => `<g id="${id}" class="part${cls ? " " + cls : ""}">${inner}</g>`;
const leaf = (id, x, y, r, s = 1, fill, cls) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${part(id, `<path d="M0 0C6 -16 24 -22 44 -14C36 4 16 12 0 0Z" fill="${fill}"/><path class="fine" d="M4 -2C14 -8 24 -11 34 -12" fill="none" style="stroke:var(--deep)" stroke-opacity=".35" stroke-width="2.4" stroke-linecap="round"/>`, `leaf ${cls ?? ""}`)}</g>`;
/** A swept pine tier: apex leans by `lean`, tips lift, the hem is scalloped. */
const tier = (x, t, w, b, lean = 0) => {
    const h = b - t, X = (k) => n(x + k * w), Y = (k) => n(b + k * h);
    return `M${n(x + lean)} ${t}C${X(0.1)} ${Y(-0.62)} ${X(0.46)} ${Y(-0.3)} ${X(0.95)} ${Y(-0.17)}C${X(1.05)} ${Y(-0.14)} ${X(1.02)} ${Y(-0.03)} ${X(0.92)} ${Y(-0.02)}C${X(0.76)} ${Y(0.03)} ${X(0.62)} ${Y(0.02)} ${X(0.5)} ${Y(-0.03)}C${X(0.38)} ${Y(0.09)} ${X(0.16)} ${Y(0.11)} ${X(0)} ${Y(0.03)}C${X(-0.16)} ${Y(0.11)} ${X(-0.38)} ${Y(0.09)} ${X(-0.5)} ${Y(-0.03)}C${X(-0.62)} ${Y(0.02)} ${X(-0.76)} ${Y(0.03)} ${X(-0.92)} ${Y(-0.02)}C${X(-1.02)} ${Y(-0.03)} ${X(-1.05)} ${Y(-0.14)} ${X(-0.95)} ${Y(-0.17)}C${X(-0.46)} ${Y(-0.3)} ${X(-0.1)} ${Y(-0.62)} ${n(x + lean)} ${t}Z`;
};
const pine = (x, base, h, fill) => `<path d="${tier(x, base - h, h * 0.2, base - h * 0.62)}${tier(x, base - h * 0.78, h * 0.29, base - h * 0.32)}${tier(x, base - h * 0.52, h * 0.37, base)}" fill="${fill}"/>`;
const mote = (id, x, y, r) => part(id, `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--core)"/>`, "mote");
const file = (dir, p, note, defs, body) =>
    writeFileSync(new URL(`${dir}/logo.svg`, import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" class="${p}" role="img" aria-label="Mistwood">\n<!-- ${note} -->\n${css(p)}\n<defs>\n${defs.join("\n")}\n</defs>\n${body.join("\n")}\n</svg>\n`);
const line = (href, stroke, w, extra = "") => `<use href="#${href}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const path = (id, d) => `<path id="${id}" class="part line" pathLength="1" d="${d}"/>`;

// 01 — the door.
{
    const p = "mwd";
    file("01-lantern-gate", p, "Lantern Gate. Two old trees lean together into a doorway; a lantern hangs where they cross, and its flame is a keyhole. Lines draw on with stroke-dashoffset 1 to 0; every .part moves alone.", [
        lin(`${p}-bark`, [200, 60, 256, 490], [0, "frost"], [0.35, "sage"], [0.8, "pine"], [1, "pine"]),
        lin(`${p}-bark2`, [340, 60, 300, 490], [0, "sage"], [0.45, "pine"], [1, "deep"]),
        lin(`${p}-path`, [256, 330, 256, 492], [0, "core", 0.95], [0.5, "hearth"], [1, "ember"]),
        rad(`${p}-lamp`, [262, 254, 56], [0, "hearth"], [0.45, "ember"], [1, "umber"]),
        rad(`${p}-air`, [262, 270, 150], [0, "hearth", 0.5], [0.5, "hearth", 0.16], [1, "hearth", 0]),
        soft(p), glow(p),
        path(`${p}-left`, "M40 474C102 480 128 444 130 388C134 256 178 142 292 100C356 78 424 92 430 140C434 178 388 188 380 156"),
        path(`${p}-right`, "M472 474C410 480 384 444 382 388C380 292 356 206 300 152C258 112 190 92 158 36"),
        `<mask id="${p}-over" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">${line(`${p}-right`, "#fff", 26)}</mask>`,
    ], [
        `<g id="${p}-logo" filter="url(#${p}-glow)">`,
        part(`${p}-air-light`, `<circle cx="262" cy="270" r="150" fill="url(#${p}-air)"/>`),
        `<g style="--o:.9">${part(`${p}-pine-1`, pine(200, 404, 120, `var(--far)`))}${part(`${p}-pine-2`, pine(318, 412, 146, `var(--far)`))}</g>`,
        part(`${p}-way`, `<path d="M262 344C288 364 218 384 226 414C232 440 198 452 178 472C170 482 178 490 190 490C232 484 286 484 326 490C340 490 346 482 340 470C328 448 292 438 286 414C280 386 316 366 262 344Z" fill="url(#${p}-path)"/>`),
        line(`${p}-right`, `url(#${p}-bark2)`, 26),
        `<g mask="url(#${p}-over)">${line(`${p}-left`, "#0a1a1a", 38, ` stroke-opacity=".6" filter="url(#${p}-soft)"`)}</g>`,
        line(`${p}-left`, `url(#${p}-bark)`, 28),
        leaf(`${p}-leaf-1`, 186, 72, -10, 1.15, "var(--sage)"), leaf(`${p}-leaf-2`, 164, 50, 196, 1.25, "var(--pine)"),
        leaf(`${p}-leaf-3`, 144, 262, 214, 1.15, "var(--sage)"), leaf(`${p}-leaf-4`, 366, 268, -20, 1.2, "var(--pine)"), leaf(`${p}-leaf-5`, 352, 92, -50, 1.05, "var(--frost)"),
        leaf(`${p}-leaf-6`, 436, 238, 40, 0.8, "var(--hearth)", "fine drift"),
        `<g id="${p}-lantern" class="part"><path d="M262 118V162" fill="none" style="stroke:var(--sage)" stroke-width="7" stroke-linecap="round"/><path id="${p}-ring" class="part" d="M246 184V178A16 16 0 0 1 278 178V184" fill="none" style="stroke:var(--sage)" stroke-width="8" stroke-linecap="round"/><path id="${p}-glass" class="part" d="M220 212H304L294 296H230Z" fill="url(#${p}-lamp)" style="stroke:var(--deep)" stroke-width="9" stroke-linejoin="round"/><path id="${p}-flame" class="part" d="M262 219C277 233 282 243 278 254C276 260 273 263 270 265L277 288H247L254 265C251 263 248 260 246 254C242 243 247 233 262 219Z" style="fill:var(--moon)"/><path id="${p}-cap" class="part" d="M208 206C228 200 240 190 246 180H278C284 190 296 200 316 206C322 208 321 217 314 217H210C203 217 202 208 208 206Z" style="fill:var(--sage)"/><path id="${p}-base" class="part" d="M226 300H298" fill="none" style="stroke:var(--sage)" stroke-width="13" stroke-linecap="round"/></g>`,
        `</g>`,
    ]);
}

// 02 — the lock.
{
    const p = "mwl";
    const tiers = [[146, 206, 414, 0], [80, 152, 254, 10], [16, 98, 148, 34]];
    const T = tiers.map(([t, w, b, l]) => tier(256, t, w, b, l));
    file("02-keyhole-pine", p, "Keyhole Pine. One great pine is the lock: the moon and the path below it make the keyhole, and through it stands another, smaller wood. Tiers sway from their tops; the light, the inner pines, frost and mist are separate .parts.", [
        lin(`${p}-t1`, [70, 170, 420, 420], [0, "sage"], [0.3, "pine"], [0.62, "deep"], [1, "deep"]),
        lin(`${p}-t2`, [110, 90, 400, 280], [0, "frost"], [0.35, "sage"], [1, "pine"]),
        lin(`${p}-t3`, [180, 20, 350, 160], [0, "frost"], [0.5, "frost"], [1, "sage"]),
        lin(`${p}-light`, [256, 250, 256, 494], [0, "core"], [0.45, "core"], [0.75, "hearth"], [1, "ember"]),
        rad(`${p}-halo`, [256, 318, 112], [0.4, "hearth", 0.6], [0.62, "hearth", 0.2], [1, "hearth", 0]),
        lin(`${p}-mist`, [20, 0, 492, 0], [0, "mist", 0], [0.3, "mist", 0.95], [0.7, "mist", 0.95], [1, "mist", 0]),
        soft(p, 6), glow(p),
        ...T.map((d, i) => `<clipPath id="${p}-c${i}"><path d="${d}"/></clipPath>`),
        `<path id="${p}-hole-shape" d="M233 360A50 50 0 1 1 279 360C282 400 300 440 326 474C332 484 326 490 316 490H196C186 490 180 484 186 474C212 440 230 400 233 360Z"/>`,
        `<clipPath id="${p}-hole-clip"><use href="#${p}-hole-shape"/></clipPath>`,
    ], [
        `<g id="${p}-logo" filter="url(#${p}-glow)">`,
        ...T.map((d, i) => part(`${p}-tier-${i + 1}`,
            `<path d="${d}" fill="url(#${p}-t${i + 1})"/>` +
            (i < 2 ? `<g clip-path="url(#${p}-c${i})"><path d="${T[i + 1]}" transform="translate(4 16)" fill="#0a1a1a" opacity=".5" filter="url(#${p}-soft)"/></g>` : "") +
            (i === 0 ? `<g clip-path="url(#${p}-c0)">${part(`${p}-halo-light`, `<circle cx="256" cy="318" r="112" fill="url(#${p}-halo)"/>`)}</g>` : ""), "tier")).slice(0, 1),
        part(`${p}-hole`, `<use href="#${p}-hole-shape" fill="url(#${p}-light)"/>`),
        `<g clip-path="url(#${p}-hole-clip)">${part(`${p}-inner-1`, pine(238, 356, 48, "var(--hearth)"), "fine")}${part(`${p}-inner-2`, pine(266, 362, 66, "var(--ember)"), "fine")}${part(`${p}-inner-way`, `<path d="M256 408C266 424 244 436 250 452C254 466 240 480 232 494H282C280 474 264 464 264 450C262 436 276 424 256 408Z" style="fill:var(--core)"/>`, "fine")}</g>`,
        ...T.map((d, i) => part(`${p}-tier-${i + 1}`,
            `<path d="${d}" fill="url(#${p}-t${i + 1})"/>` +
            (i < 2 ? `<g clip-path="url(#${p}-c${i})"><path d="${T[i + 1]}" transform="translate(4 16)" fill="#0a1a1a" opacity=".5" filter="url(#${p}-soft)"/></g>` : ""), "tier")).slice(1),
        part(`${p}-mist-1`, `<path d="M28 446C92 414 138 466 214 452C286 438 330 474 396 448C432 434 462 438 486 450" fill="none" stroke="url(#${p}-mist)" stroke-width="17" stroke-linecap="round"/>`, "mist"),
        mote(`${p}-mote-1`, 392, 118, 9), mote(`${p}-mote-2`, 426, 72, 5.5),
        `</g>`,
    ]);
}

// 03 — the key.
{
    const p = "mwk";
    const A = "M230 482C230 456 284 450 284 420C284 392 228 380 204 335A158 158 0 0 1 256 28";
    const B = "M282 482C282 456 228 450 228 420C228 392 284 380 308 335A158 158 0 0 0 256 28";
    file("03-key-tree", p, "Key Tree. A tree that is the key: two vines braid into the trunk, open into a round crown, and the wood lies inside it; two boughs on the trunk are the key's teeth. The vines draw on and meet at the top.", [
        lin(`${p}-a`, [120, 40, 290, 490], [0, "frost"], [0.5, "sage"], [1, "pine"]),
        lin(`${p}-b`, [392, 40, 222, 490], [0, "frost"], [0.5, "sage"], [1, "pine"]),
        lin(`${p}-sky`, [256, 40, 256, 330], [0, "skyt"], [1, "skyl"]),
        rad(`${p}-moonlight`, [304, 126, 100], [0, "moon", 0.6], [0.45, "moon", 0.18], [1, "moon", 0]),
        lin(`${p}-mist`, [110, 0, 402, 0], [0, "mist", 0.1], [0.5, "mist", 0.85], [1, "mist", 0.1]),
        soft(p, 4), glow(p), path(`${p}-vine-a`, A), path(`${p}-vine-b`, B),
        `<clipPath id="${p}-disc"><circle cx="256" cy="186" r="150"/><path d="M200 326H312C284 372 262 376 256 396C250 376 228 372 200 326Z"/></clipPath>`,
        `<clipPath id="${p}-mid"><rect x="180" y="352" width="152" height="84"/></clipPath>`,
        `<clipPath id="${p}-low"><rect x="200" y="432" width="112" height="40"/></clipPath>`,
        `<mask id="${p}-over" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">${line(`${p}-vine-a`, "#fff", 27)}</mask>`,
        `<mask id="${p}-over-b" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">${line(`${p}-vine-b`, "#fff", 27)}</mask>`,
    ], [
        `<g id="${p}-logo" filter="url(#${p}-glow)">`,
        `<g clip-path="url(#${p}-disc)">`,
        part(`${p}-night`, `<path d="M104 34H408V400H104Z" fill="url(#${p}-sky)"/>`),
        part(`${p}-moon`, `<circle cx="304" cy="126" r="100" fill="url(#${p}-moonlight)"/><circle cx="304" cy="126" r="31" style="fill:var(--moon)"/>`),
        part(`${p}-far`, [[150, 270, 104], [214, 262, 88], [282, 266, 78], [352, 272, 110]].map(([x, b, h]) => pine(x, b, h, "var(--far)")).join("")),
        part(`${p}-mist-1`, `<path d="M96 262C160 240 210 282 268 262S372 250 416 268V400H96Z" fill="url(#${p}-mist)" opacity=".7"/>`, "mist"),
        part(`${p}-near`, pine(186, 318, 170, "var(--near)") + pine(334, 330, 132, "var(--near)")),
        part(`${p}-window`, `<path d="M242 284H282V312H242Z" style="fill:var(--near)"/><path d="M236 288L262 264L288 288" fill="none" style="stroke:var(--frost)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M254 310V294A8 8 0 0 1 270 294V310Z" style="fill:var(--hearth)"/>`),
        part(`${p}-way`, `<path d="M254 308H270C276 322 304 334 308 350L256 400L204 350C210 334 250 322 254 308Z" style="fill:var(--hearth)"/>`),
        `</g>`,
        part(`${p}-tooth-1`, `<path d="M284 420C312 424 340 422 364 402" fill="none" style="stroke:var(--sage)" stroke-width="25" stroke-linecap="round"/>`, "tooth"),
        part(`${p}-tooth-2`, `<path d="M282 478C304 480 326 478 344 462" fill="none" style="stroke:var(--pine)" stroke-width="25" stroke-linecap="round"/>`, "tooth"),
        line(`${p}-vine-a`, `url(#${p}-a)`, 27),
        `<g mask="url(#${p}-over)"><g clip-path="url(#${p}-mid)">${line(`${p}-vine-b`, "#0a1a1a", 34, ` stroke-opacity=".6" filter="url(#${p}-soft)"`)}</g></g>`,
        line(`${p}-vine-b`, `url(#${p}-b)`, 27),
        `<g clip-path="url(#${p}-low)"><g mask="url(#${p}-over-b)">${line(`${p}-vine-a`, "#0a1a1a", 34, ` stroke-opacity=".6" filter="url(#${p}-soft)"`)}</g>${line(`${p}-vine-a`, `url(#${p}-a)`, 27)}</g>`,
        leaf(`${p}-leaf-1`, 130, 88, 206, 1.2, "var(--sage)"), leaf(`${p}-leaf-2`, 142, 72, 262, 1.1, "var(--frost)"),
        leaf(`${p}-leaf-3`, 402, 122, -8, 1.15, "var(--sage)"), leaf(`${p}-leaf-4`, 392, 268, 44, 1.1, "var(--pine)"),
        leaf(`${p}-leaf-5`, 118, 272, 150, 1.05, "var(--pine)"),
        `</g>`,
    ]);
}
