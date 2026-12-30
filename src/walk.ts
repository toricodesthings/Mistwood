// Post-sign-in walk: one camera in one wood, walking up the path toward the cottage door while the head turns left.
import { setParallaxPaused } from "./parallax";
import { prefersReducedMotion } from "./settings";
import { steady } from "./steady";
import { COMPOSITION, type Composition } from "./wood";
import { bench, front, home, place, woodpile } from "./world";

const WALK = 1100;
// One keyframe per 60 Hz frame, so the stride bob never shows as straight segments.
const STEPS = Math.round((WALK * 60) / 1000);
// CSS cubic-bezier(x1, y1, x2, y2), solved for x by Newton steps, so the keyframes can carry the curve themselves.
const bezier = (x1: number, y1: number, x2: number, y2: number) => {
    const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
    return (x: number) => {
        let t = x;
        for (let i = 0; i < 8; i++) {
            const slope = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
            if (Math.abs(slope) < 1e-6) break;
            t = Math.min(1, Math.max(0, t - (at(x1, x2, t) - x) / slope));
        }
        return at(y1, y2, t);
    };
};
// Moving on screen wants a strong ease-in-out; this one leaves promptly and comes to rest without lingering.
const glide = bezier(0.3, 0, 0.3, 1);
const smooth = (t: number) => t * t * (3 - 2 * t);
const span = (e: number, a: number, b: number) => Math.min(1, Math.max(0, (e - a) / (b - a)));
// Panes the walk carries the camera past would reach infinite scale; this bends them toward 20× with no kink while they fade.
const soft = (x: number) => (x < 0.75 ? x : 0.75 + 0.2 * Math.tanh((x - 0.75) / 0.2));

// The camera at time e, for a pane at depth d. Walking forward grows each pane as a plane at its depth would,
// 1 / (1 - dolly·d), about the door it heads for; turning the head has no parallax, so `turn` moves every pane alike.
// The path bows left and bends right into the door, so `sway` slides each pane by its depth (the sky stays put).
// Head and feet move together, the head a breath ahead; both settle on the home pose the CSS holds.
export function pose(d: number, e: number, dolly: number) {
    const turn = glide(span(e, 0, 0.92));
    const walked = glide(span(e, 0.03, 1));
    const x = dolly * d * walked;
    const passed = dolly * d >= 1;
    const scale = 1 / (1 - (passed ? soft(x) : x));
    return {
        scale,
        turn,
        sway: 140 * d * scale * Math.sin(Math.PI * walked),
        // Five steps; the camera dips on each, and nearer panes show it more.
        bob: -10 * d * Math.sin(5 * Math.PI * walked) ** 2 * Math.sin(Math.PI * walked),
        opacity: passed ? 1 - smooth(span(x, 0.4, 0.8)) : 1,
    };
}

function walk(wood: HTMLElement): Animation[] {
    const dolly = Number(getComputedStyle(wood).getPropertyValue("--dolly"));
    const k = Math.max((1.06 * wood.clientWidth) / 1600, (1.06 * wood.clientHeight) / 1000);
    return [...wood.querySelectorAll<HTMLElement>(":scope > :is(.layer, .fog)")].map((layer) => {
        const d = Number(layer.style.getPropertyValue("--d"));
        // The home pose's own turn, read back from the CSS, so the walk ends exactly where the camera then stays.
        const turn = parseFloat(getComputedStyle(layer).translate) || 0;
        const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
            const p = pose(d, i / STEPS, dolly);
            return {
                scale: String(p.scale),
                translate: `${p.turn * turn + p.sway * k}px ${p.bob * k}px`,
                opacity: p.opacity,
            };
        });
        return layer.animate(frames, { duration: WALK });
    });
}

function accountProps(c: Composition) {
    const lit = (c.moon?.x ?? 1180) > 800 ? 1 : -1;
    const [hx, hy, s] = home(c, 0.86);
    return woodpile([front(c, -31)[0], 646], s / 2, 5, lit) + bench([hx + 6 * s, hy + 9 * s], s * 0.57, lit);
}

export function arrive(play: boolean) {
    const wood = document.querySelector<HTMLElement>(".wood");
    const root = document.documentElement;
    if (!wood) return;
    const walking = play && !root.hasAttribute("data-home");
    if (!walking || prefersReducedMotion()) {
        place(wood, accountProps(COMPOSITION));
        root.toggleAttribute("data-home", true);
        if (walking) wood.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease-out" });
        return;
    }
    start(wood);
}

// Slow enough to stand still through the hold, yet still running: Chrome then paints every pane at the walk's own scale
// before the first step, not during it.
const STILL = 0.0001;

function start(wood: HTMLElement) {
    wood.dataset.walking = "";
    place(wood, accountProps(COMPOSITION));
    document.documentElement.toggleAttribute("data-home", true);
    const fades = wood.querySelector(".props > svg")?.getAnimations() ?? [];
    for (const a of fades) a.pause();
    let rate = STILL;
    let animations: Animation[] = [];
    const run = (elapsed: number) => {
        animations = walk(wood);
        for (const a of animations) {
            a.playbackRate = rate;
            a.currentTime = elapsed;
        }
        animations[0]?.finished.then(finish, () => {});
    };
    const finish = () => {
        removeEventListener("resize", onResize);
        delete wood.dataset.walking;
        setParallaxPaused(false);
    };
    const onResize = () => {
        const elapsed = Number(animations[0]?.currentTime ?? WALK);
        for (const a of animations) a.cancel();
        if (elapsed >= WALK) return finish();
        run(elapsed);
    };
    run(0);
    addEventListener("resize", onResize);
    void steady().then(() => {
        setParallaxPaused(true);
        rate = 1;
        for (const a of [...animations, ...fades]) {
            a.playbackRate = rate;
            a.play();
        }
    });
}
