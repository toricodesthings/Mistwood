import { describe, expect, it } from "vitest";
import { approach, chase } from "../../src/parallax";

describe("approach", () => {
    it("does not depend on the frame rate", () => {
        expect(approach(approach(1, 0, 8), 0, 8)).toBeCloseTo(approach(1, 0, 16), 10);
    });
});

describe("chase", () => {
    it("starts where the glide is, follows approach, and lands on the target", () => {
        const xs = chase(1, -0.5);
        expect(xs[0]).toBe(1);
        expect(xs.at(-1)).toBe(-0.5);
        expect(xs[6]).toBeCloseTo(approach(1, -0.5, 225), 10);
        for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeLessThanOrEqual(xs[i - 1]);
    });
});
