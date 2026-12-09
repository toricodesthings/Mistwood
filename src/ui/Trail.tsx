import { AppChip, appColor } from "./AppChip";
import { MarkSvg } from "./Icon";

const PATH = "M4 20C22 20 26 8 46 8S70 20 92 12";

export function Trail({ app }: { app: { name: string; color: [night: string, dawn: string] } }) {
    return (
        <div class="pair" style={{ "--app": appColor(app.color) }} aria-hidden="true">
            <span class="pair-mw">
                <MarkSvg />
            </span>
            <span class="trail">
                <svg viewBox="0 0 96 28" width="96" height="28">
                    <defs>
                        <linearGradient id="trail-ink" x1="0" x2="96" gradientUnits="userSpaceOnUse">
                            <stop offset="0" style={{ stopColor: "var(--trail-from)" }} />
                            <stop offset="1" style={{ stopColor: "var(--app)" }} />
                        </linearGradient>
                    </defs>
                    <path class="trail-glow" d={PATH} pathLength={1} />
                    <path class="trail-line" d={PATH} pathLength={1} />
                </svg>
                <i class="firefly" style={{ offsetPath: `path('${PATH}')` }} />
            </span>
            <AppChip app={app} size="lg" />
        </div>
    );
}
