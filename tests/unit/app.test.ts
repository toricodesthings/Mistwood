import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../src/app.css", import.meta.url), "utf8");

function collectFontSizes(source: string): number[] {
    const vars = new Map<string, number>();
    for (const [, name, val] of source.matchAll(/(--t-[a-z-]+)\s*:\s*([0-9.]+)px/g)) {
        vars.set(name, Number(val));
    }
    const sizes = new Set<number>();
    const resolve = (token: string): number | undefined => {
        const varMatch = token.match(/^var\((--[a-z-]+)\)$/);
        if (varMatch) return vars.get(varMatch[1]);
        const pxMatch = token.match(/^([0-9.]+)px$/);
        if (pxMatch) return Number(pxMatch[1]);
        const remMatch = token.match(/^([0-9.]+)rem$/);
        if (remMatch) return Number(remMatch[1]) * 16;
        return undefined;
    };
    for (const [, raw] of source.matchAll(/font-size\s*:\s*([^;]+);/g)) {
        const size = resolve(raw.trim());
        if (size !== undefined) sizes.add(size);
    }
    for (const [, raw] of source.matchAll(/(?:^|[;{\s])font\s*:\s*([^;]+);/g)) {
        for (const part of raw.trim().split(/[\s/]+/)) {
            const size = resolve(part);
            if (size !== undefined) sizes.add(size);
        }
    }
    return [...sizes].sort((a, b) => a - b);
}

describe("type ladder", () => {
    it("uses at most 5 distinct font sizes, with no two within 1.5px", () => {
        const sizes = collectFontSizes(css);
        expect(sizes.length).toBeGreaterThan(0);
        expect(sizes.length).toBeLessThanOrEqual(5);
        for (let i = 1; i < sizes.length; i++) {
            expect(sizes[i] - sizes[i - 1]).toBeGreaterThan(1.5);
        }
    });
});

describe("arrival wood transitions", () => {
    it("never holds the account's props, which arrive after the opening has played", () => {
        const held = css.match(/([^{}]+)\{ animation-play-state: paused; \}/)![1];
        expect(held).toContain(".midwood");
        expect(held).not.toContain(".props");
    });

    it("suppresses opener entrance animations on a pre-settled wood", () => {
        expect(css).toMatch(/:where\(:root\[data-wood="settled"\] \.wood\)\s+:is\(\.sky/);
    });
});

describe("compositor and panel stability", () => {
    it("isolates .wood from pointer-events and style/layout invalidation", () => {
        const wood = css.match(/\.wood\s*\{[^}]+\}/)![0];
        expect(wood).toContain("pointer-events: none;");
        expect(wood).toContain("contain: strict;");
    });

    it("keeps .stage column track explicit and moves the active nav pill via translate, not inset", () => {
        expect(css).toMatch(/\.stage\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
        expect(css).toContain(".side-pill[data-live] { transition: translate var(--spring-glide); }");
        expect(css).not.toContain("transition: inset");
    });
});
