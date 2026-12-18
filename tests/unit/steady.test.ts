import { afterEach, describe, expect, it, vi } from "vitest";
import { open, rest, steady } from "../../src/steady";

afterEach(() => {
    rest(false);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

// Frames arrive with the given gaps, then on time.
const frames = (gaps: number[]) => {
    let now = 0;
    let n = 0;
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.stubGlobal("requestAnimationFrame", (tick: (t: number) => void) =>
        queueMicrotask(() => tick((now += gaps[n++] ?? 16))),
    );
    return () => n;
};

class FakeCSSAnimation {
    constructor(
        public animationName: string,
        public playState: AnimationPlayState,
        private iterations: number,
        private inWood: boolean,
    ) {}
    effect = { getComputedTiming: () => ({ iterations: this.iterations }), target: { closest: () => this.inWood } };
    pause = vi.fn(() => (this.playState = "paused"));
    play = vi.fn(() => (this.playState = "running"));
}

const page = (animations: FakeCSSAnimation[]) => {
    vi.stubGlobal("CSSAnimation", FakeCSSAnimation);
    vi.stubGlobal("document", { getAnimations: () => animations });
};

describe("steady", () => {
    it.each([
        [[16, 16], 2],
        [[16, 90, 120, 16, 16], 5],
        [Array(20).fill(50), 13],
    ])("waits for on-time frames before motion starts, but never past 600 ms (%j)", async (gaps, expected) => {
        const count = frames(gaps);
        await steady();
        expect(count()).toBe(expected);
    });
});

describe("rest", () => {
    it("pauses loops and the wood's own motion, never a one-off UI animation, and resumes only what it paused", () => {
        const loop = new FakeCSSAnimation("blink", "running", Infinity, false);
        const opening = new FakeCSSAnimation("wood-fade", "running", 1, true);
        const fade = new FakeCSSAnimation("view-out", "running", 1, false);
        const held = new FakeCSSAnimation("expose", "paused", 1, true);
        page([loop, opening, fade, held]);

        rest(true);
        expect([loop, opening, fade, held].map((a) => a.playState)).toEqual(["paused", "paused", "running", "paused"]);

        rest(false);
        expect([loop, opening, fade].map((a) => a.playState)).toEqual(["running", "running", "running"]);
        expect(held.play).not.toHaveBeenCalled();
    });
});

describe("open", () => {
    it("plays the held opening once the wood settles, or keeps it for when someone looks", async () => {
        const opening = new FakeCSSAnimation("expose", "paused", 1, true);
        const other = new FakeCSSAnimation("rise", "paused", 1, false);
        page([opening, other]);
        frames([16, 16]);
        rest(true);
        await open();
        expect(opening.playState).toBe("paused");
        rest(false);
        expect(opening.playState).toBe("running");
        expect(other.play).not.toHaveBeenCalled();
    });
});
