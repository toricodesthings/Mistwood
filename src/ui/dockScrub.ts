/** The phone dock's touch gesture: hold to name a page, slide to move the lens, let go to open it. */
const HOLD_MS = 350;
const SLOP = 6;

interface Press {
    id: number;
    x: number;
    dock: HTMLElement;
    item: HTMLElement;
    scrubbing: boolean;
    timer: ReturnType<typeof setTimeout>;
}

function nearest(dock: HTMLElement, x: number): HTMLElement {
    const items = [...dock.querySelectorAll<HTMLElement>("a.rail-link")].filter((el) => el.offsetWidth > 0);
    const distance = (el: HTMLElement) => {
        const { left, width } = el.getBoundingClientRect();
        return Math.abs(left + width / 2 - x);
    };
    return items.reduce((best, el) => (distance(el) < distance(best) ? el : best));
}

export function dockScrub(moveLens: (item: HTMLElement | null) => void) {
    let press: Press | null = null;
    let swallow = false;

    const name = (item: HTMLElement) => {
        if (!press) return;
        delete press.item.dataset.tip;
        press.item = item;
        item.dataset.tip = "";
        press.scrubbing = true;
        moveLens(item);
    };

    const end = (open: boolean) => {
        if (!press) return;
        const { dock, item, scrubbing, timer } = press;
        press = null;
        clearTimeout(timer);
        delete dock.dataset.held;
        delete item.dataset.tip;
        if (!scrubbing) return;
        moveLens(null);
        if (!open) return;
        // The browser's own click follows on the pressed link, which may no longer be the chosen one.
        swallow = true;
        item.click();
    };

    return {
        onPointerDown: (event: PointerEvent & { currentTarget: HTMLElement }) => {
            swallow = false;
            const item = (event.target as Element).closest<HTMLElement>("a.rail-link");
            if (!item || event.pointerType === "mouse" || !event.isPrimary) return;
            if (!matchMedia("(width <= 767px)").matches) return;
            const dock = event.currentTarget;
            dock.dataset.held = "";
            press = {
                id: event.pointerId,
                x: event.clientX,
                dock,
                item,
                scrubbing: false,
                timer: setTimeout(() => name(item), HOLD_MS),
            };
        },
        onPointerMove: (event: PointerEvent) => {
            if (event.pointerId !== press?.id) return;
            if (!press.scrubbing && Math.abs(event.clientX - press.x) <= SLOP) return;
            clearTimeout(press.timer);
            name(nearest(press.dock, event.clientX));
        },
        onPointerUp: (event: PointerEvent) => {
            if (event.pointerId === press?.id) end(true);
        },
        onPointerCancel: (event: PointerEvent) => {
            if (event.pointerId === press?.id) end(false);
        },
        onClickCapture: (event: MouseEvent) => {
            // A keyboard or screen-reader click has no `detail`, and is never the stray one.
            if (!swallow || !event.isTrusted || event.detail === 0) return;
            swallow = false;
            event.preventDefault();
            event.stopPropagation();
        },
        onContextMenu: (event: MouseEvent) => {
            if (press) event.preventDefault();
        },
    };
}
