// Build-time only: rewrites the wood's path data as relative commands, losslessly, so the page ships fewer bytes.
// Points are kept as integers at the path's own decimal precision, so every rewritten point lands exactly where it was.

const ARITY: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 };
const TOKEN = /[MLHVCSQTZmlhvcsqtz]|-?(?:\d+\.?\d*|\.\d+)/g;

type Segment = { cmd: string; args: number[] };
type Pen = { x: number; y: number; sx: number; sy: number };

function move(pen: Pen, cmd: string, args: number[]): void {
    if (cmd === "Z") [pen.x, pen.y] = [pen.sx, pen.sy];
    else if (cmd === "H") pen.x = args[0];
    else if (cmd === "V") pen.y = args[0];
    else [pen.x, pen.y] = args.slice(-2);
    if (cmd === "M") [pen.sx, pen.sy] = [pen.x, pen.y];
}

// Where a relative command's numbers are measured from.
const origin = (pen: Pen, cmd: string, n: number): number[] =>
    cmd === "H" ? [pen.x] : cmd === "V" ? [pen.y] : Array.from({ length: n }, (_, k) => (k % 2 ? pen.y : pen.x));

// Parses path data (no arcs) into absolute segments in integer units of 10^-scale; undefined when malformed.
export function absolute(d: string, scale: number): Segment[] | undefined {
    const tokens = d.match(TOKEN) ?? [];
    const pen: Pen = { x: 0, y: 0, sx: 0, sy: 0 };
    const out: Segment[] = [];
    let cmd = "";
    for (let i = 0; i < tokens.length;) {
        const lettered = /[a-z]/i.test(tokens[i]);
        if (lettered) cmd = tokens[i++];
        const upper = cmd.toUpperCase();
        const n = ARITY[upper];
        const raw = tokens.slice(i, i + n).map((t) => Math.round(Number(t) * 10 ** scale));
        if (raw.length < n || (!n && !lettered)) return undefined;
        i += n;
        const base = cmd === upper ? raw.map(() => 0) : origin(pen, upper, n);
        const args = raw.map((v, k) => v + base[k]);
        out.push({ cmd: upper, args });
        move(pen, upper, args);
        if (upper === "M") cmd = cmd === upper ? "L" : "l";
    }
    return out;
}

const decimals = (d: string) => Math.max(0, ...(d.match(/\.\d+/g) ?? []).map((m) => m.length - 1));

function format(v: number, scale: number): string {
    const fixed = (Math.abs(v) / 10 ** scale).toFixed(scale);
    const s = (scale ? fixed.replace(/0+$/, "").replace(/\.$/, "") : fixed).replace(/^0\./, ".");
    return v < 0 && s !== "0" ? `-${s}` : s;
}

// Joins numbers with the fewest separators: a sign, or a second decimal point, already ends the previous number.
function join(nums: string[], prev: string): string {
    let out = "";
    for (const n of nums) {
        const last = out || prev;
        const needsSpace = last && !n.startsWith("-") && !(n.startsWith(".") && /\.\d*$/.test(last));
        out += (needsSpace ? " " : "") + n;
    }
    return out;
}

export function relative(d: string): string {
    const scale = decimals(d);
    const segments = scale <= 3 && !/[^MLHVCSQTZmlhvcsqtz\d.\s,-]/.test(d) ? absolute(d, scale) : undefined;
    if (!segments) return d;
    const pen: Pen = { x: 0, y: 0, sx: 0, sy: 0 };
    let out = "";
    let prev = "";
    for (const { cmd, args } of segments) {
        const base = origin(pen, cmd, args.length);
        const letter = cmd.toLowerCase();
        const nums = args.map((v, k) => format(v - base[k], scale));
        out += letter === prev && !"mz".includes(letter) ? join(nums, out) : letter + join(nums, "");
        prev = letter;
        move(pen, cmd, args);
    }
    return out;
}

export const compactPaths = (html: string): string => html.replace(/\sd="([^"]*)"/g, (_, d) => ` d="${relative(d)}"`);

// Chrome composites every element with an `opacity` as its own group, and scattered ones cost a layer each. On a shape
// with only a fill, or only a stroke, that paint's own opacity gives the same pixels; a class may animate it, so those stay,
// all but settled snow and the still stars.
export const flatOpacity = (html: string): string =>
    html.replace(/<(?:path|circle|ellipse|rect|polygon)\b[^>]*>/g, (tag) => {
        if (/\s(?:class="(?!(?:frost|star)")|(?:filter|fill-opacity|stroke-opacity)=)/.test(tag)) return tag;
        const paint = !/\sstroke=/.test(tag) ? "fill" : /\sfill="none"/.test(tag) ? "stroke" : "";
        return paint ? tag.replace(/\sopacity=/, ` ${paint}-opacity=`) : tag;
    });

type Cluster = { d: string; box: [left: number, top: number, right: number, bottom: number] };
// Chrome draws a small path from an atlas on the GPU. A larger one it paints on the CPU and uploads as a texture of its own,
// so the longest and shortest sides here keep a path inside the atlas on a large screen, in the scene's units.
const LONG = 380;
const SHORT = 95;

const joined = (a: Cluster, b: Cluster): Cluster => ({
    d: a.d + b.d,
    box: [
        Math.min(a.box[0], b.box[0]),
        Math.min(a.box[1], b.box[1]),
        Math.max(a.box[2], b.box[2]),
        Math.max(a.box[3], b.box[3]),
    ],
});
const touch = ({ box: a }: Cluster, { box: b }: Cluster) =>
    a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const fits = ({ box: [l, t, r, b] }: Cluster) => Math.max(r - l, b - t) <= LONG && Math.min(r - l, b - t) <= SHORT;

// Joins any two clusters `when` says to, until none are left.
function gather(clusters: Cluster[], when: (a: Cluster, b: Cluster) => boolean): Cluster[] {
    const out: Cluster[] = [];
    for (let next of clusters) {
        for (let i = out.findIndex((c) => when(c, next)); i >= 0; i = out.findIndex((c) => when(c, next)))
            next = joined(out.splice(i, 1)[0], next);
        out.push(next);
    }
    return out;
}

// Splits a path's separate marks into clusters that sit apart, so each paints exactly as it did in the whole.
export function clusters(d: string, spread: number): string[] {
    const marks = d.match(/M[^M]*/g) ?? [];
    const parsed = marks.map((mark) => absolute(mark, 0));
    if (marks.length < 2 || parsed.some((p) => !p)) return [d];
    const boxed = marks.map((mark, i): Cluster => {
        const pen: Pen = { x: 0, y: 0, sx: 0, sy: 0 };
        const points = parsed[i]!.flatMap(({ cmd, args }) => {
            move(pen, cmd, args);
            return cmd === "H" || cmd === "V"
                ? [[pen.x, pen.y]]
                : args.flatMap((v, k) => (k % 2 ? [[args[k - 1], v]] : []));
        });
        const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
        const pad = spread / 2 + 1;
        return {
            d: mark,
            box: [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad],
        };
    });
    const apart = gather(boxed, touch);
    if (fits(apart.reduce(joined))) return [d];
    const packed = gather(apart, (a, b) => fits(joined(a, b)));
    // Packing can make two boxes overlap; their marks still do not, so the paint is unchanged.
    return packed.map((c) => c.d);
}

/** Cuts wide paths of many marks into small ones. Only where the paint is one colour: a gradient is fitted to the whole path. */
export const atlasSized = (html: string): string =>
    html.replace(/<path\b[^>]*\/>/g, (tag) => {
        const d = tag.match(/\sd="([^"]*)"/)?.[1];
        const paint = tag.match(/\s(?:fill|stroke)="var\([^"]*"/);
        if (!d || !paint || /\s(?:id|filter|opacity)=|url\(/.test(tag)) return tag;
        const spread = Number(tag.match(/\sstroke-width="([^"]*)"/)?.[1] ?? 0);
        return clusters(d, spread)
            .map((part) => tag.replace(d, part))
            .join("");
    });
