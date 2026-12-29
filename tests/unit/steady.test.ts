import { afterEach, describe, expect, it, vi } from "vitest";
import { onRest, open, rest, setHold, steady } from "../../src/steady";

afterEach(() => {
    page([]);
    rest(false);
    setHold("dialog", false);
    setHold("nav", false);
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
    const listeners = new Set<(event: unknown) => void>();
    vi.stubGlobal("CSSAnimation", FakeCSSAnimation);
    vi.stubGlobal("document", {
        getAnimations: () => animations,
        addEventListener: (_: string, fn: (event: unknown) => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: (event: unknown) => void) => listeners.delete(fn),
    });
    // A loop mounted later, as the browser reports it starting.
    return (a: FakeCSSAnimation) => {
        animations.push(a);
        for (const fn of listeners) fn({ animationName: a.animationName, target: { getAnimations: () => [a] } });
    };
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

    it("pauses a loop that starts while resting, and stops watching once someone looks", () => {
        const mount = page([]);
        const prop = new FakeCSSAnimation("breathe", "running", Infinity, true);
        const card = new FakeCSSAnimation("card-in", "running", 1, false);

        rest(true);
        mount(prop);
        mount(card);
        expect([prop.playState, card.playState]).toEqual(["paused", "running"]);

        rest(false);
        expect(prop.playState).toBe("running");
        const later = new FakeCSSAnimation("hearth", "running", Infinity, true);
        mount(later);
        expect(later.playState).toBe("running");
    });

    it("keeps ambient motion held until every independent hold reason releases", () => {
        const loop = new FakeCSSAnimation("twinkle", "running", Infinity, true);
        page([loop]);
        const changes: boolean[] = [];
        const off = onRest((away) => changes.push(away));

        setHold("dialog", true);
        setHold("nav", true);
        expect(loop.playState).toBe("paused");
        expect(changes).toEqual([true]);

        setHold("nav", false);
        expect(loop.playState).toBe("paused");
        expect(changes).toEqual([true]);

        setHold("dialog", false);
        expect(loop.playState).toBe("running");
        expect(changes).toEqual([true, false]);
        off();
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
