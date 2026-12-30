// The wood's own clock: when its opening may start, and resting it while nobody is looking.

// Resolves after two on-time frames in a row, or 600 ms: a page that has just loaded is still painting the wood
// for the first time, and motion started then stutters.
export const steady = () =>
    new Promise<void>((resolve) => {
        const start = performance.now();
        let last = start;
        let calm = 0;
        const tick = (now: number) => {
            calm = now - last < 20 ? calm + 1 : 0;
            last = now;
            if (calm >= 2 || now - start > 600) resolve();
            else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    });

const OPENING = new Set(["wood-fade", "wood-surface", "arrive-near", "arrive-canopy", "expose", "fog-lift"]);
const held = new Set<Animation>();
const holds = new Set<string>();
const listeners = new Set<(resting: boolean) => void>();
let resting = false;

// The wood's own motion, and any loop anywhere; one-off UI motion finishes, so a flow never waits on focus.
const ambient = (a: Animation) =>
    a.effect?.getComputedTiming().iterations === Infinity ||
    Boolean((a.effect as KeyframeEffect | null)?.target?.closest(".wood"));

const hold = (a: Animation) => {
    if (a.playState === "running" && ambient(a)) {
        a.pause();
        held.add(a);
    }
};
// Loops mounted while resting (the account's props) start after the sweep, so each is caught as it starts.
const late = (event: AnimationEvent) => {
    for (const a of (event.target as Element).getAnimations())
        if (a instanceof CSSAnimation && a.animationName === event.animationName) hold(a);
};

const pauseAll = () => {
    if (typeof document.addEventListener === "function") document.addEventListener("animationstart", late);
    if (typeof document.getAnimations !== "function") return;
    // Batch reads before writes: interleaving playState/getComputedTiming with pause() forces a style recalc per animation.
    const toPause = document.getAnimations().filter((a) => a.playState === "running" && ambient(a));
    for (const a of toPause) {
        a.pause();
        held.add(a);
    }
};

const resumeAll = () => {
    if (typeof document.removeEventListener === "function") document.removeEventListener("animationstart", late);
    const toPlay = [...held].filter((a) => a.playState === "paused");
    held.clear();
    for (const a of toPlay) a.play();
};

const sync = () => {
    const next = holds.size > 0;
    if (next === resting) return;
    resting = next;
    for (const fn of listeners) fn(resting);
    if (typeof document === "undefined") return;
    if (resting) pauseAll();
    else resumeAll();
};

export function onRest(listener: (away: boolean) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

// Pauses through the animations themselves: a root attribute or class would restyle and re-raster every wood layer.
export function setHold(reason: string, active: boolean): void {
    if (active) holds.add(reason);
    else holds.delete(reason);
    sync();
}

export function rest(away: boolean): void {
    setHold("away", away);
}

// The opening is held on its first frame in CSS until the wood's first paint settles.
export function open(): Promise<void> {
    return steady().then(() => {
        for (const a of document.getAnimations())
            if (a instanceof CSSAnimation && OPENING.has(a.animationName) && a.playState === "paused") {
                if (resting) held.add(a);
                else a.play();
            }
    });
}
