import type { Signalish } from "preact";

const valueOf = (name: Signalish<string | undefined> | false): string | undefined => {
    if (!name) return undefined;
    return typeof name === "string" ? name : name.value;
};

export const cx = (...names: (Signalish<string | undefined> | false)[]) => names.map(valueOf).filter(Boolean).join(" ");
