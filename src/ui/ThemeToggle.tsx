import { useState } from "preact/hooks";
import { prefersReducedMotion } from "../settings";
import { setHold } from "../steady";
import { Button } from "./primitives/Button";

const root = document.documentElement;
const light = () => root.dataset.theme === "light";

export function ThemeToggle() {
    const [isLight, setLight] = useState(light);

    const flip = (event: MouseEvent) => {
        const next = light() ? "dark" : "light";
        const apply = () => {
            root.dataset.theme = next;
            setLight(next === "light");
            try {
                localStorage.setItem("theme", next);
            } catch {}
        };
        if (typeof document.startViewTransition !== "function" || prefersReducedMotion()) return apply();

        const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        setHold("theme", true);
        const vt = document.startViewTransition(apply);
        void vt.ready
            .then(() =>
                root.animate(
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
    };

    return (
        <Button class="theme-toggle" aria-label={isLight ? "Switch to dark" : "Switch to light"} onClick={flip}>
            <svg class="icon moon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
            </svg>
            <svg class="icon sun" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
            </svg>
        </Button>
    );
}
