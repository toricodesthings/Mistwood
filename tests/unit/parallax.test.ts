import { describe, expect, it } from "vitest";
import { approach } from "../../src/parallax";

describe("approach", () => {
    it("stays put at the target", () => {
        expect(approach(0.4, 0.4, 16)).toBe(0.4);
    });

    it("covers 1 - 1/e of the way in one time constant", () => {
        expect(approach(1, 0, 180)).toBeCloseTo(Math.exp(-1), 10);
    });

    it("does not depend on the frame rate", () => {
        expect(approach(approach(1, 0, 8), 0, 8)).toBeCloseTo(approach(1, 0, 16), 10);
    });
});
