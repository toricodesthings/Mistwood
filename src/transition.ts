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
