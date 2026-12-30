import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const { formatCssStyle } = (await import(resolve(ROOT, "tools/css-style.mjs"))) as {
    formatCssStyle: (css: string) => string;
};

describe("tools/css-style", () => {
    it("quotes unquoted url() arguments without touching already-quoted ones", () => {
        expect(formatCssStyle(".a { stroke: url(#trail-ink); }\n")).toBe('.a { stroke: url("#trail-ink"); }\n');
        expect(formatCssStyle('.a { stroke: url("#trail-ink"); }\n')).toBe('.a { stroke: url("#trail-ink"); }\n');
        expect(formatCssStyle(".a { stroke: url('#trail-ink'); }\n")).toBe(".a { stroke: url('#trail-ink'); }\n");
    });

    it("rewrites min-/max- media features to context range notation", () => {
        expect(formatCssStyle("@media (max-aspect-ratio: 3/5) { .a { display: none; } }\n")).toBe(
            "@media (aspect-ratio <= 3/5) { .a { display: none; } }\n",
        );
        expect(formatCssStyle("@media (min-width: 768px) {\n}\n")).toBe("@media (width >= 768px) {\n}\n");
        expect(formatCssStyle("@media (max-width: 640px) {\n}\n")).toBe("@media (width <= 640px) {\n}\n");
        expect(formatCssStyle("@media (hover: none) {\n}\n")).toBe("@media (hover: none) {\n}\n");
    });

    it("inserts a blank line before at-rules where required and skips valid spots", () => {
        const input = [
            "@keyframes first {",
            "    from { opacity: 0; }",
            "}",
            "@keyframes second {",
            "    from { opacity: 1; }",
            "}",
            "",
            "/* comment */",
            "@media (hover: none) {",
            "    @supports (display: grid) {",
            "        .a { display: grid; }",
            "    }",
            "}",
        ].join("\n");

        const expected = [
            "@keyframes first {",
            "    from { opacity: 0; }",
            "}",
            "",
            "@keyframes second {",
            "    from { opacity: 1; }",
            "}",
            "",
            "/* comment */",
            "@media (hover: none) {",
            "    @supports (display: grid) {",
            "        .a { display: grid; }",
            "    }",
            "}",
        ].join("\n");

        expect(formatCssStyle(input)).toBe(expected);
        expect(formatCssStyle(expected)).toBe(expected);
    });
});
