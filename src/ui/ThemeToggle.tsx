import { useState } from "preact/hooks";
import { revealTheme } from "../transition";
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
        revealTheme(apply, event.currentTarget as Element);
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
