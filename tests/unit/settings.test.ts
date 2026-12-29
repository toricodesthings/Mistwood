import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    applySettings,
    loadSettings,
    prefersReducedMotion,
    previewTheme,
    resolveTheme,
    saveSettings,
    settingsEqual,
    syncAppliedTheme,
    watchSettings,
} from "../../src/settings";

function createMemoryStorage(): Storage {
    const store = new Map<string, string>();
    return {
        get length() {
            return store.size;
        },
        clear: () => store.clear(),
        getItem: (key: string) => store.get(key) ?? null,
        key: (index: number) => [...store.keys()][index] ?? null,
        removeItem: (key: string) => {
            store.delete(key);
        },
        setItem: (key: string, value: string) => {
            store.set(key, value);
        },
    };
}

let dataset: Record<string, string | undefined>;
let storage: Storage;
let mediaMatches: Record<string, boolean>;
let mediaListeners: Record<string, Set<() => void>>;
let windowListeners: Record<string, Set<(event: StorageEvent) => void>>;

beforeEach(() => {
    dataset = {};
    storage = createMemoryStorage();
    mediaMatches = {
        "(prefers-color-scheme: light)": false,
        "(prefers-reduced-motion: reduce)": false,
        "(pointer: fine)": false,
    };
    mediaListeners = {};
    windowListeners = {};

    vi.stubGlobal("document", { documentElement: { dataset } });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("matchMedia", (query: string) => {
        const listeners = (mediaListeners[query] ??= new Set());
        return {
            get matches() {
                return Boolean(mediaMatches[query]);
            },
            addEventListener: (_type: string, cb: () => void) => listeners.add(cb),
            removeEventListener: (_type: string, cb: () => void) => listeners.delete(cb),
        };
    });
    vi.stubGlobal("window", {
        addEventListener: (type: string, cb: (event: StorageEvent) => void) => {
            (windowListeners[type] ??= new Set()).add(cb);
        },
        removeEventListener: (type: string, cb: (event: StorageEvent) => void) => {
            windowListeners[type]?.delete(cb);
        },
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("settings", () => {
    it("loads defaults when storage is empty", () => {
        expect(loadSettings()).toEqual({
            theme: "system",
            reducedMotion: false,
            reducedTransparency: false,
        });
    });

    it("resolves system theme from prefers-color-scheme", () => {
        expect(resolveTheme("system")).toBe("dark");
        mediaMatches["(prefers-color-scheme: light)"] = true;
        expect(resolveTheme("system")).toBe("light");
        expect(resolveTheme("dark")).toBe("dark");
        expect(resolveTheme("light")).toBe("light");
    });

    it("compares two settings objects by value", () => {
        const base = { theme: "system" as const, reducedMotion: false, reducedTransparency: false };
        expect(settingsEqual(base, { ...base })).toBe(true);
        expect(settingsEqual(base, { ...base, theme: "light" })).toBe(false);
        expect(settingsEqual(base, { ...base, reducedMotion: true })).toBe(false);
        expect(settingsEqual(base, { ...base, reducedTransparency: true })).toBe(false);
    });

    it("previews theme on the document without writing to storage and reverts via syncAppliedTheme", () => {
        saveSettings({ theme: "dark", reducedMotion: false, reducedTransparency: false });
        expect(storage.getItem("theme")).toBe("dark");
        expect(dataset.theme).toBe("dark");

        expect(previewTheme("light")).toBe("light");
        expect(dataset.theme).toBe("light");
        expect(storage.getItem("theme")).toBe("dark");

        expect(syncAppliedTheme()).toBe("dark");
        expect(dataset.theme).toBe("dark");
    });

    it("persists explicit choices and removes keys when reset to defaults", () => {
        saveSettings({ theme: "light", reducedMotion: true, reducedTransparency: true });
        expect(storage.getItem("theme")).toBe("light");
        expect(storage.getItem("reduced-motion")).toBe("1");
        expect(storage.getItem("reduced-transparency")).toBe("1");
        expect(dataset).toEqual({ theme: "light", motion: "reduce", transparency: "reduce" });

        saveSettings({ theme: "system", reducedMotion: false, reducedTransparency: false });
        expect(storage.getItem("theme")).toBeNull();
        expect(storage.getItem("reduced-motion")).toBeNull();
        expect(storage.getItem("reduced-transparency")).toBeNull();
        expect(dataset).toEqual({ theme: "dark" });
    });

    it("reports prefersReducedMotion from either data-motion or OS media query", () => {
        expect(prefersReducedMotion()).toBe(false);
        applySettings({ theme: "system", reducedMotion: true, reducedTransparency: false });
        expect(prefersReducedMotion()).toBe(true);

        applySettings({ theme: "system", reducedMotion: false, reducedTransparency: false });
        expect(prefersReducedMotion()).toBe(false);

        mediaMatches["(prefers-reduced-motion: reduce)"] = true;
        expect(prefersReducedMotion()).toBe(true);
    });

    it("reacts to OS scheme changes when on system theme and ignores them when pinned", () => {
        const stop = watchSettings();
        saveSettings({ theme: "system", reducedMotion: false, reducedTransparency: false });
        expect(dataset.theme).toBe("dark");

        mediaMatches["(prefers-color-scheme: light)"] = true;
        for (const cb of mediaListeners["(prefers-color-scheme: light)"]) cb();
        expect(dataset.theme).toBe("light");

        saveSettings({ theme: "dark", reducedMotion: false, reducedTransparency: false });
        mediaMatches["(prefers-color-scheme: light)"] = false;
        for (const cb of mediaListeners["(prefers-color-scheme: light)"]) cb();
        expect(dataset.theme).toBe("dark");

        stop();
    });

    it("syncs settings when another tab updates localStorage", () => {
        const stop = watchSettings();
        storage.setItem("theme", "light");
        storage.setItem("reduced-motion", "1");
        storage.setItem("reduced-transparency", "1");

        for (const cb of windowListeners.storage) {
            cb({ key: "theme" } as StorageEvent);
        }
        expect(dataset).toEqual({ theme: "light", motion: "reduce", transparency: "reduce" });
        stop();
    });
});
