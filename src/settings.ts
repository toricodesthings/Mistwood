import { ensureParallax, setParallaxPaused } from "./parallax";

export type ThemeChoice = "system" | "dark" | "light";
export type ResolvedTheme = "dark" | "light";

export interface MistwoodSettings {
    theme: ThemeChoice;
    reducedMotion: boolean;
    reducedTransparency: boolean;
}

const THEME_KEY = "theme";
const MOTION_KEY = "reduced-motion";
const TRANSPARENCY_KEY = "reduced-transparency";

function readStorage(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function writeStorage(key: string, value: string | null): void {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch {}
}

export function systemTheme(): ResolvedTheme {
    return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
    switch (choice) {
        case "light":
            return "light";
        case "dark":
            return "dark";
        case "system":
            return systemTheme();
        default: {
            const _exhaustive: never = choice;
            return _exhaustive;
        }
    }
}

export function loadSettings(): MistwoodSettings {
    const storedTheme = readStorage(THEME_KEY);
    const theme: ThemeChoice = storedTheme === "light" || storedTheme === "dark" ? storedTheme : "system";
    return {
        theme,
        reducedMotion: readStorage(MOTION_KEY) === "1",
        reducedTransparency: readStorage(TRANSPARENCY_KEY) === "1",
    };
}

export function settingsEqual(a: MistwoodSettings, b: MistwoodSettings): boolean {
    return (
        a.theme === b.theme && a.reducedMotion === b.reducedMotion && a.reducedTransparency === b.reducedTransparency
    );
}

export function previewTheme(choice: ThemeChoice): ResolvedTheme {
    const resolved = resolveTheme(choice);
    if (typeof document !== "undefined") document.documentElement.dataset.theme = resolved;
    return resolved;
}

export function syncAppliedTheme(): ResolvedTheme {
    return previewTheme(loadSettings().theme);
}

export function prefersReducedMotion(): boolean {
    if (typeof document !== "undefined" && document.documentElement.dataset.motion === "reduce") return true;
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function applySettings(settings: MistwoodSettings): void {
    previewTheme(settings.theme);
    if (typeof document !== "undefined") {
        const root = document.documentElement;
        if (settings.reducedMotion) root.dataset.motion = "reduce";
        else delete root.dataset.motion;
        if (settings.reducedTransparency) root.dataset.transparency = "reduce";
        else delete root.dataset.transparency;
    }
    const reduced = prefersReducedMotion();
    setParallaxPaused(reduced);
    if (!reduced) ensureParallax();
}

export function saveSettings(settings: MistwoodSettings): void {
    writeStorage(THEME_KEY, settings.theme === "system" ? null : settings.theme);
    writeStorage(MOTION_KEY, settings.reducedMotion ? "1" : null);
    writeStorage(TRANSPARENCY_KEY, settings.reducedTransparency ? "1" : null);
    applySettings(settings);
}

export function watchSettings(): () => void {
    const cleanups: (() => void)[] = [];
    if (typeof matchMedia === "function") {
        const scheme = matchMedia("(prefers-color-scheme: light)");
        const onScheme = () => {
            if (loadSettings().theme === "system") previewTheme("system");
        };
        scheme.addEventListener("change", onScheme);
        cleanups.push(() => scheme.removeEventListener("change", onScheme));

        const motion = matchMedia("(prefers-reduced-motion: reduce)");
        const onMotion = () => applySettings(loadSettings());
        motion.addEventListener("change", onMotion);
        cleanups.push(() => motion.removeEventListener("change", onMotion));
    }
    if (typeof window !== "undefined") {
        const onStorage = (event: StorageEvent) => {
            if (
                event.key === null ||
                event.key === THEME_KEY ||
                event.key === MOTION_KEY ||
                event.key === TRANSPARENCY_KEY
            ) {
                applySettings(loadSettings());
            }
        };
        window.addEventListener("storage", onStorage);
        cleanups.push(() => window.removeEventListener("storage", onStorage));
    }
    return () => {
        for (const cleanup of cleanups) cleanup();
    };
}
