import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { pose, steady } from "../../src/walk";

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
            if (dolly * d < 1) expect(end).toMatchObject({ scale: 1 / (1 - dolly * d), opacity: 1 });
            else expect(end.opacity).toBe(0);
        }
    });

    it("bows the path to one side only, the sky not at all", () => {
        for (const e of times) {
            expect(pose(0, e, dolly).sway).toBe(0);
            for (const d of depths) expect(pose(d, e, dolly).sway).toBeGreaterThanOrEqual(0);
        }
    });

    it("moves the camera one way only: nearer panes grow more, nothing shrinks back", () => {
        for (let i = 1; i < times.length; i++)
            for (let j = 0; j < depths.length; j++) {
                const now = pose(depths[j], times[i], dolly);
                expect(now.scale).toBeGreaterThanOrEqual(pose(depths[j], times[i - 1], dolly).scale);
                expect(now.turn).toBeGreaterThanOrEqual(pose(depths[j], times[i - 1], dolly).turn);
                if (j) expect(now.scale).toBeGreaterThanOrEqual(pose(depths[j - 1], times[i], dolly).scale);
                expect(now.scale).toBeLessThan(25);
            }
    });

    it("waits for on-time frames before walking, but never past 600 ms", async () => {
        const settle = async (gaps: number[]) => {
            let now = 0;
            let frames = 0;
            vi.spyOn(performance, "now").mockReturnValue(0);
            vi.stubGlobal("requestAnimationFrame", (tick: (t: number) => void) =>
                queueMicrotask(() => tick((now += gaps[frames++] ?? 16))),
            );
            await steady();
            vi.unstubAllGlobals();
            vi.restoreAllMocks();
            return frames;
        };
        expect(await settle([16, 16])).toBe(2);
        expect(await settle([16, 90, 120, 16, 16])).toBe(5);
        expect(await settle(Array(20).fill(50))).toBe(13);
    });
});
