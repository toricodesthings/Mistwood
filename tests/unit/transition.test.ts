import { afterEach, describe, expect, it, vi } from "vitest";
import { transition, vtName } from "../../src/transition";

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("vtName", () => {
    it("sanitizes arbitrary IDs into valid CSS custom-idents", () => {
        expect(vtName("device", "sess:123/abc.4")).toBe("device-sess_123_abc_4");
        expect(vtName("app", "cadence")).toBe("app-cadence");
    });
});

describe("transition", () => {
    it("runs update and onDone immediately when startViewTransition is unavailable", async () => {
        vi.stubGlobal("document", { documentElement: { dataset: {} } });
        const update = vi.fn();
        const onDone = vi.fn();

        transition(update, onDone);
        await Promise.resolve();

        expect(update).toHaveBeenCalledOnce();
        expect(onDone).toHaveBeenCalledOnce();
    });

    it("skips view transition when prefers-reduced-motion is reduce", async () => {
        const startViewTransition = vi.fn();
        vi.stubGlobal("document", { documentElement: { dataset: {} }, startViewTransition });
        vi.stubGlobal("matchMedia", () => ({ matches: true }));
        const update = vi.fn();
        const onDone = vi.fn();

        transition(update, onDone);
        await Promise.resolve();

        expect(startViewTransition).not.toHaveBeenCalled();
        expect(update).toHaveBeenCalledOnce();
        expect(onDone).toHaveBeenCalledOnce();
    });

    it("scopes data-vt='ui' across overlapping transitions and clears it once all finish", async () => {
        const dataset: Record<string, string | undefined> = {};
        const resolvers: (() => void)[] = [];
        const startViewTransition = vi.fn((cb: () => Promise<void>) => {
            void cb();
            return {
                finished: new Promise<void>((resolve) => {
                    resolvers.push(resolve);
                }),
            };
        });
        vi.stubGlobal("document", { documentElement: { dataset }, startViewTransition });
        vi.stubGlobal("matchMedia", () => ({ matches: false }));

        const firstDone = vi.fn();
        const secondDone = vi.fn();

        transition(() => {}, firstDone);
        expect(dataset.vt).toBe("ui");

        transition(() => {}, secondDone);
        expect(dataset.vt).toBe("ui");

        resolvers[0]();
        await Promise.resolve();
        await Promise.resolve();
        expect(firstDone).toHaveBeenCalledOnce();
        expect(dataset.vt).toBe("ui");

        resolvers[1]();
        await Promise.resolve();
        await Promise.resolve();
        expect(secondDone).toHaveBeenCalledOnce();
        expect(dataset.vt).toBeUndefined();
    });
});
