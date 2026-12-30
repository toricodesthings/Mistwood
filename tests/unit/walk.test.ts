import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pose } from "../../src/walk";

const css = readFileSync(new URL("../../src/app.css", import.meta.url), "utf8");
const dolly = Number(css.match(/--dolly:\s*([\d.]+)/)![1]);
const depths = [0.03, 0.07, 0.08, 0.2, 0.22, 0.35, 0.38, 0.6, 0.8];
const times = Array.from({ length: 101 }, (_, i) => i / 100);

describe("walk", () => {
    it("starts on the opening view and ends on the home pose the CSS holds", () => {
        for (const d of depths) {
            expect(pose(d, 0, dolly)).toMatchObject({ scale: 1, turn: 0, opacity: 1 });
            expect(pose(d, 0, dolly).bob).toBeCloseTo(0, 9);
            expect(pose(d, 0, dolly).sway).toBeCloseTo(0, 9);
            const end = pose(d, 1, dolly);
            expect(end.turn).toBeCloseTo(1, 9);
            expect(end.bob).toBeCloseTo(0, 9);
            expect(end.sway).toBeCloseTo(0, 9);
            const expectedEnd = dolly * d < 1 ? { scale: 1 / (1 - dolly * d), opacity: 1 } : { opacity: 0 };
            expect(end).toMatchObject(expectedEnd);
        }
    });

    it("bows the path to one side only, the sky not at all", () => {
        for (const e of times) {
            expect(pose(0, e, dolly).sway).toBe(0);
            for (const d of depths) expect(pose(d, e, dolly).sway).toBeGreaterThanOrEqual(0);
        }
    });

    it("moves the camera one way only: nearer panes grow more, nothing shrinks back", () => {
        for (let i = 1; i < times.length; i++) {
            for (let j = 0; j < depths.length; j++) {
                const now = pose(depths[j], times[i], dolly);
                expect(now.scale).toBeGreaterThanOrEqual(pose(depths[j], times[i - 1], dolly).scale);
                expect(now.turn).toBeGreaterThanOrEqual(pose(depths[j], times[i - 1], dolly).turn);
                expect(now.scale).toBeLessThan(25);
            }
            for (let j = 1; j < depths.length; j++) {
                expect(pose(depths[j], times[i], dolly).scale).toBeGreaterThanOrEqual(
                    pose(depths[j - 1], times[i], dolly).scale,
                );
            }
        }
    });
});
