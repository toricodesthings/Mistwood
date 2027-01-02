// Draws the logo: node developer-docs/design/wireframes/final/logo/draw.mjs
import { writeFileSync } from "node:fs";
const p = "mwr";
const n = (v) => +v.toFixed(1);
// [night, first light]: the scene's pigments (src/app.css), kept warm and close together.
const PIGMENT = {
    lichen: ["#93a188", "#64803f"], moss: ["#66795f", "#46603a"], shade: ["#466048", "#34502f"], grain: ["#2b3a30", "#22351f"],
    skyt: ["#141b1e", "#a5bdb4"], skyl: ["#3e4a48", "#f0dfb4"], moon: ["#e6e0cc", "#fff7e4"], crater: ["#c6bfa4", "#ecd9ac"],
    far: ["#364744", "#8fa77f"], near: ["#0f1718", "#2f4729"], mist: ["#8d9a96", "#f6ead0"], ground: ["#2b3632", "#a3ab6c"], roof: ["#c3c5b4", "#5b4732"],
    hearth: ["#e6a55e", "#d98f3e"], rowan: ["#b43c32", "#a23b22"], lit: ["#e0614f", "#cf5b3f"], dusk: ["#6f231f", "#6b2413"],
};
// light-dark() in a style attribute, not a <style>: the app's CSP blocks inline sheets. Plain attributes behind it serve editors without var().
const set = Object.entries(PIGMENT).map(([k, [night, day]]) => `--${k}:light-dark(${day},${night})`).join(";");
const v = (c) => `fill="${PIGMENT[c][0]}" style="fill:var(--${c})"`;
const s = (c, w, o = 1) => `fill="none" stroke="${PIGMENT[c][0]}" style="stroke:var(--${c})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` stroke-opacity="${o}"` : ""}`;
const stops = (l) => l.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${PIGMENT[c][0]}" style="stop-color:var(--${c})" stop-opacity="${a}"/>`).join("");
const lin = (id, [x1, y1, x2, y2], ...l) => `<linearGradient id="${p}-${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(l)}</linearGradient>`;
const rad = (id, [x, y, r], ...l) => `<radialGradient id="${p}-${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}">${stops(l)}</radialGradient>`;
const part = (id, inner, cls = "") => `<g id="${p}-${id}" class="part${cls && ` ${cls}`}">${inner}</g>`;
const tier = (x, t, w, b) => {
    const h = b - t, X = (k) => n(x + k * w), Y = (k) => n(b + k * h);
    return `M${x} ${n(t)}C${X(0.1)} ${Y(-0.62)} ${X(0.46)} ${Y(-0.3)} ${X(0.95)} ${Y(-0.17)}C${X(1.05)} ${Y(-0.14)} ${X(1.02)} ${Y(-0.03)} ${X(0.92)} ${Y(-0.02)}C${X(0.76)} ${Y(0.03)} ${X(0.62)} ${Y(0.02)} ${X(0.5)} ${Y(-0.03)}C${X(0.38)} ${Y(0.09)} ${X(0.16)} ${Y(0.11)} ${x} ${Y(0.03)}C${X(-0.16)} ${Y(0.11)} ${X(-0.38)} ${Y(0.09)} ${X(-0.5)} ${Y(-0.03)}C${X(-0.62)} ${Y(0.02)} ${X(-0.76)} ${Y(0.03)} ${X(-0.92)} ${Y(-0.02)}C${X(-1.02)} ${Y(-0.03)} ${X(-1.05)} ${Y(-0.14)} ${X(-0.95)} ${Y(-0.17)}C${X(-0.46)} ${Y(-0.3)} ${X(-0.1)} ${Y(-0.62)} ${x} ${n(t)}Z`;
};
const pine = (x, base, h, c) => `<path d="${tier(x, base - h, h * 0.2, base - h * 0.62)}${tier(x, base - h * 0.78, h * 0.29, base - h * 0.32)}${tier(x, base - h * 0.52, h * 0.37, base)}" ${v(c)}/>`;
const CX = 256, CY = 214, R = 156;
const at = (r, deg) => [n(CX + r * Math.sin((deg * Math.PI) / 180)), n(CY - r * Math.cos((deg * Math.PI) / 180))];
/** An arc round the crown, clock degrees: 0 is the top. */
const arc = (r, a, b) => `M${at(r, a)}A${r} ${r} 0 0 1 ${at(r, b)}`;
const berry = (id, x, y, r) => part(id, `<circle cx="${x}" cy="${y}" r="${r}" ${v("rowan")}/><path d="M${n(x - r * 0.55)} ${n(y - r * 0.2)}A${n(r * 0.62)} ${n(r * 0.62)} 0 0 1 ${n(x + r * 0.05)} ${n(y - r * 0.62)}" ${s("lit", n(r * 0.26))}/><circle class="fine" cx="${n(x + r * 0.28)}" cy="${n(y + r * 0.42)}" r="${n(r * 0.16)}" ${v("dusk")}/>`, "berry");
const leaflet = (x, y, r, l, c) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 0C${n(l * 0.25)} ${n(-l * 0.3)} ${n(l * 0.7)} ${n(-l * 0.28)} ${l} 0C${n(l * 0.7)} ${n(l * 0.28)} ${n(l * 0.25)} ${n(l * 0.3)} 0 0Z" ${v(c)}/>`;
/** A fern on the ring's own circle: it leaves the bark at clock degree `root`, then runs level with it from `a` to `b`, every leaf one size. */
const fern = (id, side, { root, a, b, r, pairs, size, w }) => {
    const on = (rad, deg) => at(rad, deg * side), way = Math.sign(b - a) * side;
    const leaves = Array.from({ length: pairs }, (_, i) => {
        const deg = a + ((b - a) * i) / pairs, turn = deg * side + (way < 0 ? 180 : 0), [x, y] = on(r, deg);
        return leaflet(x, y, n(turn - 40 * way), size, "moss") + leaflet(x, y, n(turn + 34 * way), n(size * 0.85), "shade");
    }).join("");
    const [x, y] = on(r, b);
    return part(id, `<path d="M${on(158, root)}Q${on(r, (root * 2 + a) / 3)} ${on(r, a)}A${r} ${r} 0 0 ${way > 0 ? 1 : 0} ${x} ${y}" ${s("shade", w)}/>${leaves}${leaflet(x, y, n(b * side + (way < 0 ? 180 : 0) + 16 * way), size, "moss")}`, `leaf ${side < 0 ? "left" : "right"}`);
};
const vine = (id, d) => `<path id="${p}-${id}" class="part line" pathLength="1" d="${d}"/>`;
const use = (id, paint, w, extra = "") => `<use href="#${p}-${id}" fill="none" stroke="${paint}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;
const box = `filterUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"`;
const mask = (id, of) => `<mask id="${p}-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">${use(of, "#fff", 27)}</mask>`;
const contact = (over, under) => `<g mask="url(#${p}-on-${under})">${use(over, "#0b0f0b", 35, ` stroke-opacity=".42" filter="url(#${p}-soft)"`)}</g>`;

const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" class="${p}" role="img" aria-label="Mistwood" style="color-scheme:light dark;${set}">
<!-- Rowan Key. A rowan that is the key to the wood: two vines plait into the shaft and open into a round lens, a bough and one vine's end are the teeth,
     and its berries carry Mistwood's accent. Every .part moves alone; the vines draw on (stroke-dashoffset 1 to 0) and meet at the top.
     To find up close: a keyhole worn into the moon, an owl in the tall pine, a hare by the path, chimney smoke, a firefly in the plait. -->
<defs>
${lin("bark", [256, 50, 256, 480], [0, "lichen"], [0.75, "moss"], [1, "moss"])}
${lin("sky", [256, 60, 256, 330], [0, "skyt"], [1, "skyl"])}
${rad("halo", [308, 150, 84], [0.3, "moon", 0.2], [0.6, "moon", 0.07], [1, "moon", 0])}
${rad("rim", [CX, CY + 34, 182], [0.72, "near", 0], [1, "near", 0.38])}
${lin("bough", [284, 420, 320, 420], [0, "shade"], [1, "moss"])}
${lin("path", [256, 330, 256, 400], [0, "hearth"], [1, "hearth", 0.75])}
<filter id="${p}-soft" ${box}><feGaussianBlur stdDeviation="4"/></filter>
${vine("vine-a", `M178 474C186 457 203 459 219 462C248 467 280 449 280 425C280 400 223 373 ${at(R, 208)}A${R} ${R} 0 0 1 ${at(R, 3)}`)}
${vine("vine-b", `M335 449C327 473 298 477 274 464C254 453 232 446 232 425C232 400 289 373 ${at(R, 152)}A${R} ${R} 0 0 0 ${at(R, -3)}`)}
${mask("on-vine-a", "vine-a")}${mask("on-vine-b", "vine-b")}
<clipPath id="${p}-lens"><circle cx="${CX}" cy="${CY}" r="147"/><path d="M190 345H322C296 374 268 382 256 396C244 382 216 374 190 345Z"/></clipPath>
<clipPath id="${p}-upper"><rect x="180" y="372" width="152" height="52"/></clipPath>
<clipPath id="${p}-lower"><rect x="200" y="430" width="112" height="60"/></clipPath>
</defs>
<g id="${p}-logo" transform="translate(0 -7)">
<g clip-path="url(#${p}-lens)">
${part("night", `<path d="M100 60H412V410H100Z" fill="url(#${p}-sky)"/>`)}
${part("stars", [[176, 118, 2.6], [222, 108, 2], [232, 150, 1.8], [150, 176, 2], [262, 116, 2.4], [352, 104, 1.8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${v("moon")}/>`).join(""), "fine")}
${part("moon", `<circle cx="308" cy="150" r="84" fill="url(#${p}-halo)"/><circle cx="308" cy="150" r="31" ${v("moon")}/><path class="fine" d="M304.500 151.500A7.500 7.500 0 1 1 311.500 151.500L314.500 165H301.500Z" ${v("crater")}/><g class="fine" ${v("crater")}><circle cx="324" cy="157" r="3.200"/><circle cx="291" cy="158" r="2.400"/></g>`)}
${part("far", [[142, 300, 100], [208, 292, 88], [288, 292, 74], [360, 300, 108]].map(([x, b, h]) => pine(x, b, h, "far")).join(""))}
${part("mist", `<path d="M96 294C160 274 210 310 268 292S372 282 416 298V410H96Z" ${v("mist")} opacity=".34"/>`, "mist")}
${part("near", pine(176, 346, 176, "near") + pine(346, 350, 138, "near"))}
${part("owl", `<circle cx="169" cy="262" r="2.600" ${v("hearth")}/><circle cx="178" cy="262" r="2.600" ${v("hearth")}/>`, "fine")}
${part("smoke", `<path d="M273 274C266 262 282 256 275 243C271 235 278 230 281 224" ${s("mist", 3.5, 0.6)}/>`, "fine")}
${part("ground", `<path d="M96 338C140 322 196 330 248 332H264C312 330 372 320 416 336V410H96Z" ${v("ground")}/>`)}
${part("home", `<path d="M268 290V277H278V300Z" ${v("near")}/><path d="M234 302L256 283L278 302V334H234Z" ${v("near")}/><path d="M228 306L256 282L284 306" ${s("roof", 6.5)}/>`)}
${part("window", `<path d="M248 334V317A8 8 0 0 1 264 317V334Z" ${v("hearth")}/>`)}
${part("way", `<path d="M248 333H264C274 344 254 350 268 360C280 368 292 368 294 378L256 410L226 384C228 372 252 370 248 358C244 348 252 344 248 333Z" fill="url(#${p}-path)"/>`)}
${part("hare", `<path transform="translate(-13 -15)" d="M300 356C298 348 303 342 309 342C308 336 305 329 307 326C310 326 312 333 313 337C314 332 317 326 320 327C321 331 318 337 317 341C321 344 321 349 317 351C319 354 319 357 318 358H302Z" ${v("mist")}/>`, "fine")}
<circle cx="${CX}" cy="${CY}" r="147" fill="url(#${p}-rim)"/>
</g>
${part("glint", `<path d="${arc(133, -62, -30)}" ${s("moon", 3, 0.32)}/><path d="${arc(133, -24, -20)}" ${s("moon", 3, 0.32)}/>`, "fine")}
${[-1, 1].map((side, i) => fern(`fern-${i + 1}`, side, { root: 78, a: 66, b: 33, r: 181, pairs: 5, size: 22, w: 4.5 })).join("\n")}
${[-1, 1].map((side, i) => fern(`fern-${i + 3}`, side, { root: 94, a: 104, b: 115, r: 181, pairs: 2, size: 20, w: 4.5 })).join("\n")}
${part("tooth-1", `<path d="M280 424C300 428 320 425 338 411" fill="none" stroke="url(#${p}-bough)" stroke-width="23" stroke-linecap="round"/><path class="fine" d="M304 423C316 423 326 419 335 411" ${s("grain", 2, 0.55)}/>`, "tooth")}
${use("vine-a", `url(#${p}-bark)`, 27)}
<g clip-path="url(#${p}-upper)">${contact("vine-b", "vine-a")}</g>
${use("vine-b", `url(#${p}-bark)`, 27)}
<g clip-path="url(#${p}-lower)">${contact("vine-a", "vine-b")}${use("vine-a", `url(#${p}-bark)`, 27)}</g>
${part("grain", [[160, -150, -124], [152, -140, -106], [161, -98, -76], [151, -72, -34], [160, -28, 6], [152, 12, 40], [161, 66, 92], [151, 84, 122], [160, 112, 146]].map(([r, a, b]) => `<path d="${arc(r, a, b)}" ${s("grain", 2, 0.4)}/>`).join("") + `<path d="M${at(158, 50)}m-5 0a5 3.500 45 1 0 10 0a5 3.500 45 1 0 -10 0" ${s("grain", 2, 0.55)}/><path d="M184 468C191 459 205 462 220 465M331 455C324 468 309 472 294 469" ${s("grain", 2, 0.55)}/>`, "fine")}
${part("firefly", `<circle cx="256" cy="426" r="3.600" ${v("hearth")}/>`, "fine")}
${part("cluster-1", [[84, 196, 13], [101, 214, 13], [78, 219, 13], [94, 236, 12]].map(([x, y, r], i) => berry(`berry-${i + 1}`, x, y, r)).join(""), "cluster")}
${part("cluster-2", [[428, 196, 13], [411, 214, 13], [434, 219, 13], [418, 236, 12]].map(([x, y, r], i) => berry(`berry-${i + 5}`, x, y, r)).join(""), "cluster")}
</g>
</svg>
`.replace(/(\.\d*?)0+(?=[\s"A-Z])/g, (m, d) => (d === "." ? "" : d));
// Each file goes to public/, which the app reads, and beside the wireframe.
const save = (name, svg) => ["04-rowan-key/", "../../../../../public/"].forEach((dir) => writeFileSync(new URL(dir + name, import.meta.url), svg));
save("logo.svg", out);

const c = Object.fromEntries(Object.entries(PIGMENT).map(([k, [night]]) => [k, night]));
const ring = (d, paint, w) => `<path d="${d}" fill="none" stroke="${paint}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
save("favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><title>Mistwood</title>
<circle cx="16" cy="12.500" r="10" fill="${c.skyl}"/><circle cx="20" cy="8.800" r="2.700" fill="${c.moon}"/>
<path d="M12.500 5.500L16 11H14.800L18.500 17.500H6.800L10.200 11H9Z" fill="${c.near}"/><path d="M15.200 20.500V17A1.800 1.800 0 0 1 18.800 17V20.500Z" fill="${c.hearth}"/>
<circle cx="16" cy="12.500" r="10.500" fill="none" stroke="#82946f" stroke-width="3"/>
${ring("M16 23V29.500M16 25.800H21M16 29.500H22", "#82946f", 3)}
<g fill="#c9443a" stroke="${c.near}" stroke-width=".600"><circle cx="5.200" cy="15.400" r="2.900"/><circle cx="9.800" cy="19.600" r="2.900"/><circle cx="5.600" cy="20.200" r="2.900"/></g>
</svg>
`.replace(/(\.\d*?)0+(?=[\s"A-Z])/g, (m, d) => (d === "." ? "" : d)));
