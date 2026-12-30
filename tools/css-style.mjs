// Deterministic CSS code-style check and auto-fix matching Codacy's Stylelint CodeStyle rules.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BLOCKLESS_AT_RULES = new Set(["@import", "@charset", "@namespace", "@layer"]);

function quoteUrls(css) {
    return css.replace(/url\(\s*([^"'()\s]+)\s*\)/g, 'url("$1")');
}

function toRangeNotation(line) {
    if (!line.trimStart().startsWith("@media")) return line;
    return line.replace(/\((min|max)-(width|height|aspect-ratio|resolution):([^)]+)\)/g, (_, bound, prop, val) => {
        const op = bound === "min" ? ">=" : "<=";
        return `(${prop} ${op} ${val.trim()})`;
    });
}

function atRuleName(trimmed) {
    if (!trimmed.startsWith("@")) return undefined;
    let end = 1;
    while (
        end < trimmed.length &&
        trimmed[end] !== " " &&
        trimmed[end] !== "\t" &&
        trimmed[end] !== "(" &&
        trimmed[end] !== "{"
    ) {
        end += 1;
    }
    return trimmed.slice(0, end);
}

function needsBlankLineBeforeAtRule(currentTrimmed, prevTrimmed) {
    const name = atRuleName(currentTrimmed);
    if (!name || !prevTrimmed) return false;
    if (prevTrimmed.endsWith("*/") || prevTrimmed.endsWith("{")) return false;
    if (BLOCKLESS_AT_RULES.has(name) && atRuleName(prevTrimmed) === name && prevTrimmed.endsWith(";")) return false;
    return true;
}

export function formatCssStyle(css) {
    const quoted = quoteUrls(css);
    const lines = quoted.split("\n").map(toRangeNotation);
    const out = [];
    for (const line of lines) {
        const prev = out.at(-1);
        if (prev !== undefined && needsBlankLineBeforeAtRule(line.trim(), prev.trim())) out.push("");
        out.push(line);
    }
    return out.join("\n");
}

function runCli() {
    const fix = process.argv.includes("--fix");
    const current = readFileSync("src/app.css", "utf8");
    const next = formatCssStyle(current);
    if (next === current) return;
    if (fix) {
        writeFileSync("src/app.css", next, "utf8");
        return;
    }
    process.stderr.write("src/app.css has style issues. Run `pnpm format` to fix.\n");
    process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
    runCli();
}
