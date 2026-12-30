// Build-time only: marks the scenery a tall phone never shows, so its browser can skip it.
import { absolute, readNumberEnd } from "./svg-path";
import { pose } from "./walk";

type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number];
type Point = [x: number, y: number];
type Node = { tag: string; kind: string; at: number; kids: Node[] };

// The widest screen (width over height) that skips scenery, the walk's reach and the near trees' first scale, as in app.css.
export const TALL = 3 / 5;
export const DOLLY = 1.875;
const ARRIVE = 0.8;
// Room for strokes, blurs and swaying, in viewBox units.
const SLACK = 60;

// The strip of a pane at depth d that a tall screen ever shows: as the page opens, through the walk, and at home, where
// the door rests at 56% of the width. The wood is 106% of the screen's height, and its middle is at 800.
export function strip(d: number): [left: number, right: number] {
    const width = (TALL * 1000) / 1.06;
    let left = 800 - width / 2 / ARRIVE;
    let right = 800 + width / 2 / ARRIVE;
    for (let i = 0; i <= 220; i++) {
        const { scale, turn, sway, opacity } = pose(d, i / 220, DOLLY);
        if (opacity <= 0) continue;
        const door = width / 2 - 468 + turn * (0.06 * width + 468) + sway;
        left = Math.min(left, 332 - door / scale);
        right = Math.max(right, 332 + (width - door) / scale);
    }
    return [left - SLACK, right + SLACK];
}

function attr(tag: string, name: string): string | undefined {
    const needle = `${name}="`;
    let from = 0;
    while (from < tag.length) {
        const pos = tag.indexOf(needle, from);
        if (pos === -1) return undefined;
        const prev = tag[pos - 1];
        if (pos > 0 && (prev === " " || prev === "\t" || prev === "\n" || prev === "\r")) {
            const start = pos + needle.length;
            const end = tag.indexOf('"', start);
            return end === -1 ? undefined : tag.slice(start, end);
        }
        from = pos + 1;
    }
    return undefined;
}
const num = (tag: string, name: string) => Number(attr(tag, name) ?? 0);

function numbers(s: string): number[] {
    const out: number[] = [];
    for (let i = 0; i < s.length;) {
        const end = readNumberEnd(s, i, true);
        if (end > i) out.push(Number(s.slice(i, end)));
        i = end > i ? end : i + 1;
    }
    return out;
}

const STEPS = new Map<string, (v: number[]) => Matrix>([
    ["translate", ([x, y = 0]) => [1, 0, 0, 1, x, y]],
    ["scale", ([x, y = x]) => [x, 0, 0, y, 0, 0]],
    [
        "rotate",
        ([deg, x = 0, y = 0]) => {
            const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
            return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
        },
    ],
    ["matrix", (v) => v as Matrix],
]);
const move = (points: Point[], [a, b, c, d, e, f]: Matrix) =>
    points.map(([x, y]): Point => [a * x + c * y + e, b * x + d * y + f]);

function parseTransforms(value: string): [name: string, args: string][] {
    const out: [string, string][] = [];
    for (const part of value.split(")")) {
        const open = part.indexOf("(");
        if (open === -1) continue;
        const name = part.slice(0, open).trim();
        if (name) out.push([name, part.slice(open + 1)]);
    }
    return out;
}

// A node's own `transform`, last step first; undefined for a step this doesn't know.
const placed = (tag: string, points: Point[] | undefined) =>
    parseTransforms(attr(tag, "transform") ?? "").reduceRight<Point[] | undefined>((at, [name, args]) => {
        const step = STEPS.get(name);
        return at && step ? move(at, step(numbers(args))) : undefined;
    }, points);

const box = (x: number, y: number, w: number, h: number): Point[] => [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
];
const pairs = (v: number[]) => Array.from({ length: v.length >> 1 }, (_, i): Point => [v[2 * i], v[2 * i + 1]]);

// A curve never leaves its control points.
function traced(d: string): Point[] | undefined {
    if (/[^MLHVCSQTZmlhvcsqtz\d.\s,-]/.test(d)) return undefined;
    let [x, y] = [0, 0];
    return absolute(d, 3)?.flatMap(({ cmd, args }) => {
        const points = pairs(cmd === "H" ? [args[0], y] : cmd === "V" ? [x, args[0]] : args);
        [x, y] = points.at(-1) ?? [x, y];
        return points.map(([px, py]): Point => [px / 1000, py / 1000]);
    });
}

// Points each shape stays between, before its own transform; a kind that isn't here is always kept.
const SHAPES = new Map<string, (tag: string) => Point[] | undefined>([
    ["path", (tag) => traced(attr(tag, "d") ?? "")],
    ["polygon", (tag) => pairs(numbers(attr(tag, "points") ?? ""))],
    [
        "circle",
        (tag) => {
            const r = num(tag, "r");
            return box(num(tag, "cx") - r, num(tag, "cy") - r, 2 * r, 2 * r);
        },
    ],
    [
        "ellipse",
        (tag) => {
            const [rx, ry] = [num(tag, "rx"), num(tag, "ry")];
            return box(num(tag, "cx") - rx, num(tag, "cy") - ry, 2 * rx, 2 * ry);
        },
    ],
    [
        "rect",
        (tag) =>
            /\s(?:width|height)="[^"]*%"/.test(tag)
                ? undefined
                : box(num(tag, "x"), num(tag, "y"), num(tag, "width"), num(tag, "height")),
    ],
]);

const GROUPS = new Set(["g", "symbol", "use", "svg", "div"]);
const UNSEEN = new Set(["defs", "symbol", "clipPath", "filter"]);

function parse(html: string): Node {
    const root: Node = { tag: "", kind: "", at: 0, kids: [] };
    const open = [root];
    for (const m of html.matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g)) {
        if (m[1]) {
            open.pop();
            continue;
        }
        const node = { tag: m[0], kind: m[2], at: m.index, kids: [] };
        open.at(-1)!.kids.push(node);
        if (!m[3]) open.push(node);
    }
    return root;
}

const outside = (points: Point[] = [], left: number, right: number) =>
    points.length > 0 && (points.every(([x]) => x < left) || points.every(([x]) => x > right));

// Adds `class="beyond"` to every shape, or whole group of them, that stays outside its pane's strip.
export function markBeyond(html: string): string {
    const root = parse(html);
    const ids = new Map<string, Node>();
    const index = (node: Node) => {
        const id = attr(node.tag, "id");
        if (id) ids.set(id, node);
        node.kids.forEach(index);
    };
    index(root);

    const bounds = (node: Node): Point[] | undefined => {
        const { tag, kind } = node;
        const shape = SHAPES.get(kind);
        if (shape) return placed(tag, shape(tag));
        if (!GROUPS.has(kind) || /\s[xy]="/.test(tag)) return undefined;
        const copy = ids.get(attr(tag, "href")?.slice(1) ?? "");
        if (kind === "use") return copy && placed(tag, bounds(copy));
        const inside = node.kids.map(bounds);
        return inside.every((at) => at !== undefined) ? placed(tag, inside.flat()) : undefined;
    };
    // A copy made with `use` would vanish with the shape it copies.
    const copied = (node: Node): boolean => /\sid="/.test(node.tag) || node.kids.some(copied);

    const beyond: Node[] = [];
    const strips = new Map<string, [number, number]>();
    const visit = (node: Node, place: (points: Point[] | undefined) => Point[] | undefined, pane: string) => {
        const d = node.tag.match(/--d:([\d.]+)/)?.[1] ?? pane;
        if (!strips.has(d)) strips.set(d, strip(Number(d)));
        const [left, right] = strips.get(d)!;
        if (outside(place(bounds(node)), left, right) && !copied(node)) beyond.push(node);
        else
            for (const kid of node.kids.filter((k) => !UNSEEN.has(k.kind)))
                visit(kid, (points) => place(placed(node.tag, points)), d);
    };
    visit(root, (points) => points, "0");

    let out = "";
    let from = 0;
    for (const { tag, kind, at } of beyond) {
        const marked = /\sclass="/.test(tag)
            ? tag.replace(/\sclass="/, `$&beyond `)
            : tag.replace(`<${kind}`, `$& class="beyond"`);
        out += html.slice(from, at) + marked;
        from = at + tag.length;
    }
    return out + html.slice(from);
}
