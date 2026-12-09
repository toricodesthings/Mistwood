import type { Signalish } from "preact";

export const cx = (...names: (Signalish<string | undefined> | false)[]) => names.filter(Boolean).join(" ");
