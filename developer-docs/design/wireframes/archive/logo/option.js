import { mount } from "/developer-docs/design/wireframes/app-kit/mount.tsx";

/** Runs the real sign-in with this option's logo.svg standing where the shipped mark is. */
export async function mountLogo(option, dir) {
    const svg = await (await fetch(`${dir}/logo.svg`)).text();
    const place = () => document.querySelectorAll(".mark > svg:not([data-new]), .pair-mw > svg:not([data-new]), .side-head > svg:not([data-new])").forEach((old) => {
        old.outerHTML = svg.replace("<svg", "<svg data-new");
    });
    new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
    await mount(option);
}
