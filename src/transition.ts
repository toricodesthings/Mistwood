import { prefersReducedMotion } from "./settings";
import { setHold } from "./steady";

// Scoped UI view transitions: keeps the ambient wood live and lets Preact flush before the new snapshot.
let active = 0;

export function vtName(prefix: string, id: string): string {
    return `${prefix}-${id.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
}

export function transition(update: () => void | Promise<void>, onDone?: () => void): void {
    const canTransition =
        typeof document !== "undefined" &&
        typeof document.startViewTransition === "function" &&
        !prefersReducedMotion();

    if (!canTransition) {
        void Promise.resolve(update()).then(() => onDone?.());
        return;
    }

    const root = document.documentElement;
    active += 1;
    root.dataset.vt = "ui";
    setHold("vt", true);

    const vt = document.startViewTransition(async () => {
        await update();
        await new Promise<void>((resolve) => queueMicrotask(() => queueMicrotask(resolve)));
    });

    void vt.finished
        .finally(() => {
            active = Math.max(0, active - 1);
            if (active === 0) {
                delete root.dataset.vt;
                setHold("vt", false);
            }
            onDone?.();
        })
        .catch(() => {});
}

/** Paints the new theme over the old one in a circle growing from `origin`. */
export function revealTheme(apply: () => void, origin: Element): void {
    if (typeof document.startViewTransition !== "function" || prefersReducedMotion()) return apply();

    const box = origin.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    setHold("theme", true);
    const vt = document.startViewTransition(async () => {
        apply();
        // Lets Preact redraw before the new snapshot.
        await new Promise<void>((resolve) => queueMicrotask(() => queueMicrotask(resolve)));
    });
    void vt.ready
        .then(() =>
            document.documentElement.animate(
                { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                {
                    duration: 560,
                    easing: "cubic-bezier(0.23, 1, 0.32, 1)",
                    pseudoElement: "::view-transition-new(root)",
                },
            ),
        )
        .catch(() => {});
    void vt.finished.finally(() => setHold("theme", false)).catch(() => {});
}
