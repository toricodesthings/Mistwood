import { onRest } from "./steady";

export const approach = (from: number, to: number, dt: number): number => to + (from - to) * Math.exp(-dt / 180);

// One glide toward the pointer: approach's curve, sampled finely enough that its chords never show, ending on the target.
const SPAN = 900;
const STEPS = 24;
export const chase = (from: number, to: number): number[] =>
    Array.from({ length: STEPS + 1 }, (_, i) => (i === STEPS ? to : approach(from, to, (i / STEPS) * SPAN)));

// Retargets at most this often; between retargets the compositor carries the glide.
const GAP = 50;

// Top-level subscription rather than useEffect: eases each wood layer toward the pointer. Each glide is a Web Animation,
// because writing a transform from script every frame re-layerizes the whole wood on the main thread.
let paused = false;
let resting = false;
let started = false;
let resetGlide: (() => void) | null = null;

export function setParallaxPaused(next: boolean): void {
    paused = next;
    if (paused) resetGlide?.();
}

export function ensureParallax(): void {
    if (started || typeof matchMedia !== "function" || !matchMedia("(pointer: fine)").matches) return;
    parallax();
}

export function parallax(): void {
    started = true;
    const target = { x: 0, y: 0 };
    // The glide in flight: from where, toward where, since when.
    const glide = { fx: 0, fy: 0, x: 0, y: 0, at: -Infinity };
    let glides: Animation[] = [];
    let last = -Infinity;
    let timer = 0;
    const cancel = () => {
        if (timer) {
            clearTimeout(timer);
            timer = 0;
        }
        for (const a of glides) a.cancel();
        glides = [];
        Object.assign(glide, { fx: 0, fy: 0, x: 0, y: 0, at: -Infinity });
    };
    resetGlide = cancel;
    onRest((away) => {
        resting = away;
        if (away) cancel();
    });
    const retarget = () => {
        timer = 0;
        if (paused || resting) return;
        const now = performance.now();
        last = now;
        Object.assign(glide, {
            fx: approach(glide.fx, glide.x, now - glide.at),
            fy: approach(glide.fy, glide.y, now - glide.at),
            ...target,
            at: now,
        });
        const xs = chase(glide.fx, glide.x);
        const ys = chase(glide.fy, glide.y);
        for (const a of glides) a.cancel();
        const atHome = document.documentElement.hasAttribute("data-home");
        // Gathered on each glide: the account's props and depth-registered fog join the wood.
        glides = [...document.querySelectorAll<HTMLElement>(".wood > :is(.layer, .fog)")]
            .filter((el) => !(atHome && el.matches(".near, .fog-near")))
            .map((el) => {
                const d = Number(el.style.getPropertyValue("--d"));
                const frames = xs.map((x, i) => ({
                    transform: `translate3d(${(-x * d * 28).toFixed(2)}px, ${(-ys[i] * d * 12).toFixed(2)}px, 0)`,
                }));
                return el.animate(frames, { duration: SPAN, fill: "forwards" });
            });
    };
    addEventListener(
        "pointermove",
        (event) => {
            if (paused || resting) return;
            target.x = (event.clientX / innerWidth) * 2 - 1;
            target.y = (event.clientY / innerHeight) * 2 - 1;
            if (!timer) timer = window.setTimeout(retarget, Math.max(0, last + GAP - performance.now()));
        },
        { passive: true },
    );
}
