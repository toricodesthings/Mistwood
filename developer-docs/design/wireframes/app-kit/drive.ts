import type { Step } from "./screens";

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

export async function drive(steps: Step[]) {
    for (const [kind, text, value] of steps) {
        await wait();
        if (kind === "type") {
            const label = [...document.querySelectorAll("label")].find((l) => l.textContent?.includes(text));
            const input = label?.control as HTMLInputElement | null;
            if (!input) throw new Error(`No field labelled "${text}"`);
            input.value = value!;
            input.dispatchEvent(new Event("input", { bubbles: true }));
        } else {
            const buttons = [...document.querySelectorAll<HTMLElement>("button, [role=menuitem], [role=tab], a")];
            const hit = buttons.find((b) => (b.textContent?.trim() === text || b.getAttribute("aria-label") === text) && !(b as HTMLButtonElement).disabled);
            if (!hit) throw new Error(`No button "${text}"`);
            // Radix menus open on pointerdown, which click() alone doesn't send.
            hit.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }));
            hit.click();
        }
    }
    await wait();
}
