// After sign in the camera walks from the opener into the account's view of the same wood: the opener's layers fly past
// at their own depth while the new view settles in under them. Identical in every scene option.
import { h } from "preact";
import { COMPOSITION, paint, type Composition } from "/src/wood";
import { boot, Page, Rail } from "./pages.tsx";
import { place } from "./world.ts";

export interface Camera {
    /** The viewBox point the camera walks toward; it stays put while the wood grows around it. Each scene solves it so the
     *  opener's cottage, carried by the move, lands on the arriving cottage (whose base wood.ts keeps at y 646). */
    toward: [number, number];
    /** How far forward: a layer at depth d scales by 1 / (1 - push × d). */
    push: number;
    /** Turn: the whole view slides this far (viewBox units, + is left to right). */
    turn?: number;
    /** Sidestep: near layers slide further than far ones (+ steps left, so the wood slides right). */
    step?: number;
    /** Tilt: + looks up, so the wood slides down. */
    tilt?: number;
}

interface Scene {
    name: string;
    caption: string;
    wood: Partial<Composition>;
    camera: Camera;
    props: (c: Composition) => { mid?: string; floor?: string; near?: string };
}

const WALK = 2600;
const STEPS = 24;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function walk(from: HTMLElement, to: HTMLElement, cam: Camera, at: number | null): Animation[] {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const grow = (d: number, e: number) => 1 / Math.max(0.3, 1 - cam.push * d * e);
    const shift = (d: number, e: number) => [(cam.turn ?? 0) + (cam.step ?? 0) * d, cam.tilt ?? 0].map((v) => v * e);
    const animations: Animation[] = [];
    const move = (wood: HTMLElement, arriving: boolean) => {
        for (const layer of wood.querySelectorAll<HTMLElement>(":scope > .layer")) {
            const d = Number(layer.style.getPropertyValue("--d"));
            const box = layer.getBoundingClientRect();
            const k = Math.max(box.width / 1600, box.height / 1000);
            const left = (box.width - 1600 * k) / 2;
            const top = box.height - 1000 * k;
            layer.style.transformOrigin = `${left + cam.toward[0] * k}px ${top + cam.toward[1] * k}px`;
            const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
                const e = ease(i / STEPS);
                // The arriving view is the same move seen from where it ends. Far layers track it exactly, so the cottage and
                // moon of both views stay one; floor and near layers barely shrink, so their edges never open a gap.
                const scale = arriving ? Math.max(d <= 0.2 ? 0.3 : 0.94, grow(d, e) / grow(d, 1)) : grow(d, e);
                // A point of the arriving view sits where the opener's point would be: O + (P - O) × scale + shift × (e - scale).
                const [x, y] = shift(d, e).map((v, i) => (arriving ? v - shift(d, 1)[i] * scale : v));
                // Near things fly past and fade; the new near things fade in as they come up beside you.
                const fade = d < 0.6 ? 1 : arriving ? Math.min(1, Math.max(0, (e - 0.35) * 2)) : Math.max(0, 1 - e * 2.4);
                return { scale: String(scale), translate: `${x * k}px ${y * k}px`, opacity: fade };
            });
            animations.push(layer.animate(frames, { duration: WALK, fill: "both" }));
        }
    };
    if (!reduce) {
        move(from, false);
        move(to, true);
    }
    const dissolve = from.animate(
        [{ opacity: 1 }, { opacity: 1, offset: reduce ? 0 : 0.22 }, { opacity: 0, offset: reduce ? 1 : 0.62 }, { opacity: 0 }],
        { duration: reduce ? 400 : WALK, fill: "both" },
    );
    animations.push(dissolve);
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
    const Layout = ({ data }: { data: Parameters<typeof Page>[0]["data"] }) =>
        h("main", { class: "shell" }, h(Rail, {}), h("div", { class: "door account" }, h(Page, { data }), h("i", { class: "door-frost", "aria-hidden": "true" })));
    await boot({ name: scene.name, caption: scene.caption, wood: scene.wood }, Layout);
    const to = document.querySelector<HTMLElement>(".wood")!;
    to.classList.add("arrive");
    place(to, scene.props(dest));
    // ?still shows the arrival settled; ?at=0..1 freezes the walk there.
    const at = query.has("at") ? Number(query.get("at")) : query.has("still") ? 1 : null;
    if (at === 1) return;
    // The opener's clip path keeps its own id so both woods can paint at once.
    to.insertAdjacentHTML("afterend", paint(COMPOSITION).replaceAll("pondClip", "pondClipOpener"));
    const from = to.nextElementSibling as HTMLElement;
    from.classList.add("leave");
    let walking = walk(from, to, scene.camera, at);
    // Origins are in pixels, so a resize mid-walk rebuilds the move at the same moment.
    addEventListener("resize", () => {
        if (!from.isConnected) return;
        const time = Number(walking[0].currentTime) / WALK;
        for (const a of walking) a.cancel();
        walking = walk(from, to, scene.camera, at ?? time);
        if (at === null) for (const a of walking) a.play();
    });
}
