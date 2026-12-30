import { afterEach, describe, expect, it, vi } from "vitest";
import { dockScrub } from "../../../src/ui/dockScrub";

function link(left: number) {
    const el = {
        dataset: {} as Record<string, string>,
        offsetWidth: 60,
        click: vi.fn(),
        closest: () => el,
        getBoundingClientRect: () => ({ left, width: 60 }),
    };
    return el;
}

function slide() {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const items = [link(0), link(60)];
    const dock = { dataset: {}, querySelectorAll: () => items };
    const moveLens = vi.fn();
    const scrub = dockScrub(moveLens);
    const pointer = (clientX: number) =>
        ({
            pointerId: 1,
            pointerType: "touch",
            isPrimary: true,
            clientX,
            target: items[0],
            currentTarget: dock,
        }) as never;
    scrub.onPointerDown(pointer(30));
    scrub.onPointerMove(pointer(90));
    return { scrub, items, pointer };
}

const click = (detail: number) => ({ isTrusted: true, detail, preventDefault: vi.fn(), stopPropagation: vi.fn() });

afterEach(() => vi.unstubAllGlobals());

describe("dockScrub", () => {
    it("opens the page slid to and swallows only the browser's own stray click", () => {
        const { scrub, items, pointer } = slide();
        scrub.onPointerUp(pointer(90));
        expect(items[1].click).toHaveBeenCalledOnce();

        const keyboard = click(0);
        scrub.onClickCapture(keyboard as never);
        expect(keyboard.preventDefault).not.toHaveBeenCalled();

        const stray = click(1);
        scrub.onClickCapture(stray as never);
        expect(stray.preventDefault).toHaveBeenCalledOnce();
    });

    it("opens nothing when the touch is cancelled", () => {
        const { scrub, items, pointer } = slide();
        scrub.onPointerCancel(pointer(90));
        expect(items[1].click).not.toHaveBeenCalled();
    });
});
