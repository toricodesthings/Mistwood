// Build-time only: rewrites the wood's path data as relative commands, losslessly, so the page ships fewer bytes.
// Points are kept as integers at the path's own decimal precision, so every rewritten point lands exactly where it was.

const ARITY: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 };
const COMMANDS = new Set("MLHVCSQTZmlhvcsqtz");

const isDigit = (ch: string | undefined): boolean => ch !== undefined && ch >= "0" && ch <= "9";

function readDigits(s: string, i: number): number {
    while (isDigit(s[i])) i += 1;
    return i;
}

function readExponent(s: string, i: number): number {
    if (s[i] !== "e") return i;
    const expStart = s[i + 1] === "-" ? i + 2 : i + 1;
    const expEnd = readDigits(s, expStart);
    return expEnd > expStart ? expEnd : i;
}

export function readNumberEnd(s: string, start: number, allowExp = false): number {
    let i = s[start] === "-" ? start + 1 : start;
    const intEnd = readDigits(s, i);
    i = intEnd;
    let hasDigit = intEnd > (s[start] === "-" ? start + 1 : start);
    if (s[i] === ".") {
        const fracEnd = readDigits(s, i + 1);
        hasDigit = hasDigit || fracEnd > i + 1;
        i = fracEnd;
    }
    if (!hasDigit) return start;
    return allowExp ? readExponent(s, i) : i;
}

function tokenizePath(d: string): string[] {
    const tokens: string[] = [];
    for (let i = 0; i < d.length;) {
        const ch = d[i];
        if (COMMANDS.has(ch)) {
            tokens.push(ch);
            i += 1;
            continue;
        }
        const end = readNumberEnd(d, i);
        if (end > i) tokens.push(d.slice(i, end));
        i = end > i ? end : i + 1;
    }
    return tokens;
}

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
    const tokens = tokenizePath(d);
    const pen: Pen = { x: 0, y: 0, sx: 0, sy: 0 };
    const out: Segment[] = [];
    let cmd = "";
    for (let i = 0; i < tokens.length;) {
        const lettered = COMMANDS.has(tokens[i]);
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
    let s = fixed;
    if (scale) {
        let end = s.length;
        while (end > 0 && s[end - 1] === "0") end -= 1;
        if (end > 0 && s[end - 1] === ".") end -= 1;
        s = s.slice(0, end);
    }
    if (s.startsWith("0.")) s = s.slice(1);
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
// with only a fill, or only a stroke, that paint's own opacity gives the same pixels; a class may animate it, so those stay.
export const flatOpacity = (html: string): string =>
    html.replace(/<(?:path|circle|ellipse|rect|polygon)\b[^>]*>/g, (tag) => {
        if (/\s(?:class|filter|fill-opacity|stroke-opacity)=/.test(tag)) return tag;
        const paint = !/\sstroke=/.test(tag) ? "fill" : /\sfill="none"/.test(tag) ? "stroke" : "";
        return paint ? tag.replace(/\sopacity=/, ` ${paint}-opacity=`) : tag;
    });
