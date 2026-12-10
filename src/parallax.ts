export const approach = (from: number, to: number, dt: number): number => to + (from - to) * Math.exp(-dt / 180);

// Top-level subscription rather than useEffect: eases each wood layer toward the pointer, one rAF loop while it moves.
export function parallax(): void {
    // Gathered as each glide starts: the account's props join the wood after sign-in.
    const gather = () =>
        [...document.querySelectorAll<HTMLElement>(".wood .layer")].map(
            (el) => [el.style, Number(el.style.getPropertyValue("--d"))] as const,
        );
    let layers = gather();
    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let last = 0;
    let frame = 0;
    const tick = (now: number) => {
        const dt = Math.max(0, Math.min(64, now - last));
        last = now;
        x = approach(x, tx, dt);
        y = approach(y, ty, dt);
        for (const [style, d] of layers)
            style.transform = `translate3d(${(-x * d * 28).toFixed(2)}px, ${(-y * d * 12).toFixed(2)}px, 0)`;
        frame = Math.abs(x - tx) + Math.abs(y - ty) < 0.001 ? 0 : requestAnimationFrame(tick);
    };
    addEventListener(
        "pointermove",
        (event) => {
            tx = (event.clientX / innerWidth) * 2 - 1;
            ty = (event.clientY / innerHeight) * 2 - 1;
            if (frame) return;
            layers = gather();
            last = performance.now();
            frame = requestAnimationFrame(tick);
        },
        { passive: true },
    );
}
