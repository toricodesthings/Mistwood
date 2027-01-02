// 11's walk: after sign in the head turns left and the walk goes on toward home: the opener swings off to the right while the account's
// view of the same wood comes in from the left, near things passing faster than far ones. Identical in every scene option.
import { COMPOSITION, paint, type Composition } from "/src/wood";
import { boot } from "./pages.tsx";
import { place } from "./world.ts";

export interface Camera {
    /** Sidestep while turning: near layers slide this much further right than far ones (the walk curves left). */
    step?: number;
    /** + looks up, so the wood slides down. */
    tilt?: number;
}

interface Scene {
    name: string;
    caption: string;
    wood: Partial<Composition>;
    camera: Camera;
    props: (c: Composition) => { mid?: string; floor?: string; near?: string };
}

const WALK = 3400;
const STEPS = 48;
const BASE = 646;
const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Everything the move needs follows from where the two cottages stand: the scale gives the walk, the place gives the turn. */
export function solve(dest: Composition, cam: Camera) {
    const g = dest.cottage!.s! / COMPOSITION.cottage!.s!;
    const push = (1 - 1 / g) / 0.2;
    const step = cam.step ?? 0;
    const tilt = cam.tilt ?? 0;
    // Walking toward the wood's left edge keeps every layer's left edge on one line, so the seam the turn opens is straight.
    const turn = dest.cottage!.x - COMPOSITION.cottage!.x * g - step * 0.2;
    return { push, turn, step, tilt, origin: [0, BASE + tilt / (g - 1)] as [number, number] };
}

function walk(from: HTMLElement, to: HTMLElement, dest: Composition, cam: Camera, at: number | null): Animation[] {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { push, turn, step, tilt, origin } = solve(dest, cam);
    const grow = (d: number, w: number) => 1 / Math.max(0.3, 1 - push * d * w);
    // The head leads, turning over the first 40% while the walk is barely under way, but never further than the arriving
    // midwood has grown: its left edge sits at turn × (turned - grown), so the new view never shows an edge.
    const turned = (e: number) => {
        const r = Math.min(1, e / 0.4);
        return r * r * (3 - 2 * r) * (grow(0.2, inOut(e)) / grow(0.2, 1));
    };
    // Three soft footfalls, felt more by near things than far ones, gone by the time you stop.
    const shift = (d: number, e: number) => {
        const w = inOut(e);
        const bob = -6 * (0.25 + d) * Math.sin(6 * Math.PI * w) ** 2 * Math.sin(Math.PI * w);
        return [turn * turned(e) + step * d * w, tilt * w + bob];
    };
    const animations: Animation[] = [];
    const move = (wood: HTMLElement, arriving: boolean) => {
        for (const layer of wood.querySelectorAll<HTMLElement>(":scope > .layer")) {
            const d = Number(layer.style.getPropertyValue("--d"));
            const box = layer.getBoundingClientRect();
            const k = Math.max(box.width / 1600, box.height / 1000);
            const left = (box.width - 1600 * k) / 2;
            const top = box.height - 1000 * k;
            layer.style.transformOrigin = `${left + origin[0] * k}px ${top + origin[1] * k}px`;
            const feather = 320 * k;
            if (!arriving) {
                layer.style.maskImage = `linear-gradient(90deg, transparent, #000 ${feather}px)`;
                layer.style.maskSize = `calc(100% + ${feather}px) 100%`;
                layer.style.maskRepeat = "no-repeat";
            }
            const end = shift(d, 1);
            const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
                const e = i / STEPS;
                const w = inOut(e);
                // The arriving view is the same move seen from where it ends, so the two cottages stay one. Floor and near
                // layers barely shrink and keep up with the turn, so their edges never open a gap.
                const scale = arriving ? Math.max(d <= 0.2 ? 0.3 : Math.max(0.94, turned(e)), grow(d, w) / grow(d, 1)) : grow(d, w);
                const [x, y] = shift(d, e).map((v, j) => (arriving ? v - end[j] * scale : v));
                // Near things sweep across with the turn and are gone by its middle; the new ones fade in as you walk up to them.
                const fade = d < 0.6 ? 1 : arriving ? Math.min(1, Math.max(0, (w - 0.35) * 2)) : Math.max(0, 1 - turned(e) * 1.8);
                const frame: Keyframe = { scale: String(scale), translate: `${x * k}px ${y * k}px`, opacity: fade };
                // The opener's left edge softens into mist as soon as the turn pulls it into view.
                if (!arriving) frame.maskPosition = `${-feather * (1 - Math.min(1, e / 0.05))}px 0`;
                return frame;
            });
            animations.push(layer.animate(frames, { duration: WALK, fill: "both" }));
        }
    };
    if (!reduce) {
        move(from, false);
        move(to, true);
    }
    // The opener stays whole while it slides off, then fades over the last of the walk where both views already agree.
    const dissolve = from.animate(
        [{ opacity: 1 }, { opacity: 1, offset: reduce ? 0 : 0.62 }, { opacity: 0, offset: reduce ? 1 : 0.92 }, { opacity: 0 }],
        { duration: reduce ? 400 : WALK, fill: "both" },
    );
    animations.push(dissolve);
    // Fog and vignette are screen-wide and the same in both woods: the opener's carry the walk, the arrival's take over as it fades.
    for (const veil of to.querySelectorAll<HTMLElement>(":scope > :not(.layer)"))
        animations.push(
            veil.animate([{ opacity: 0 }, { opacity: 0, offset: reduce ? 0 : 0.62 }, { opacity: 1, offset: reduce ? 1 : 0.92 }, { opacity: 1 }], {
                duration: reduce ? 400 : WALK,
                fill: "both",
            }),
        );
    // Once the walk ends the opener's wood leaves the page; nothing of it keeps painting.
    dissolve.finished.then(() => from.remove(), () => {});
    if (at !== null)
        for (const a of animations) {
            a.currentTime = at * (reduce ? 400 : WALK);
            a.pause();
        }
    return animations;
}

export async function mountScene(scene: Scene) {
    const query = new URLSearchParams(location.search);
    const dest: Composition = { ...COMPOSITION, ...scene.wood };
    // The moon is the one thing both views share in the sky, so it goes where the move carries the opener's moon.
    const { push, turn, step, tilt, origin } = solve(dest, scene.camera);
    const sky = 1 / (1 - push * 0.03);
    const moon = COMPOSITION.moon!;
    dest.moon = {
        x: Math.round(origin[0] + (moon.x - origin[0]) * sky + turn + step * 0.03),
        y: Math.round(origin[1] + (moon.y - origin[1]) * sky + tilt),
    };
    // The card centres in the open ground between the side bar and home, so this is where home's woodpile begins on screen.
    const home = () => {
        const k = Math.max(innerWidth / 1600, innerHeight / 1000);
        const x = (innerWidth - 1600 * k) / 2 + (dest.cottage!.x! - 35 * dest.cottage!.s!) * k;
        document.documentElement.style.setProperty("--home", `${Math.round(x)}px`);
    };
    home();
    addEventListener("resize", home);
    await boot({ name: scene.name, caption: scene.caption, wood: { ...scene.wood, moon: dest.moon } });
    const to = document.querySelector<HTMLElement>(".wood")!;
    to.classList.add("arrive");
    place(to, scene.props(dest));
    // ?still shows the arrival settled; ?at=0..1 freezes the walk there.
    const at = query.has("at") ? Number(query.get("at")) : query.has("still") ? 1 : null;
    if (at === 1) return;
    // The opener's clip path keeps its own id so both woods can paint at once; it paints over the arrival and slides off it.
    to.insertAdjacentHTML("afterend", paint(COMPOSITION).replaceAll("pondClip", "pondClipOpener"));
    const from = to.nextElementSibling as HTMLElement;
    from.classList.add("leave");
    // Only its sky is opaque, so the arrival shows wherever the turn has moved the opener's sky away.
    from.style.background = "none";
    let walking = walk(from, to, dest, scene.camera, at);
    // Origins are in pixels, so a resize mid-walk rebuilds the move at the same moment.
    addEventListener("resize", () => {
        if (!from.isConnected) return;
        const time = Number(walking[0].currentTime) / WALK;
        for (const a of walking) a.cancel();
        walking = walk(from, to, dest, scene.camera, at ?? time);
        if (at === null) for (const a of walking) a.play();
    });
}
