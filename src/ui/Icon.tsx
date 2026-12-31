import { h, type ComponentChildren } from "preact";
import logo from "../assets/mistwood-logo.svg?raw";

export type IconName =
    | "mail"
    | "google"
    | "github"
    | "alert"
    | "back"
    | "check"
    | "idcard"
    | "refresh"
    | "monitor"
    | "phone"
    | "close"
    | "chevron"
    | "user"
    | "apps"
    | "camera"
    | "info"
    | "help"
    | "terms"
    | "privacy"
    | "compass"
    | "signout"
    | "sliders"
    | "sun"
    | "moon";

const ICONS: Record<IconName, () => ComponentChildren> = {
    mail: () => (
        <>
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path d="m3.5 7 8.5 6 8.5-6" />
        </>
    ),
    github: () => (
        <>
            <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4" />
            <path d="M9 18c-4.51 2-5-2-7-2" />
        </>
    ),
    google: () => <path d="M20.5 12h-8.5M20.5 12a8.5 8.5 0 1 1-2.5-6" />,
    idcard: () => (
        <>
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <circle cx="9" cy="11" r="2.2" />
            <path d="M5.8 16.2a3.6 3.6 0 0 1 6.4 0M14.5 10h3.5M14.5 13.5h2.5" />
        </>
    ),
    refresh: () => (
        <>
            <path d="M20 11a8 8 0 0 0-14.8-3.6M4 4v4h4" />
            <path d="M4 13a8 8 0 0 0 14.8 3.6M20 20v-4h-4" />
        </>
    ),
    monitor: () => (
        <>
            <rect x="3" y="4.5" width="18" height="12" rx="2" />
            <path d="M8.5 20h7M12 16.5V20" />
        </>
    ),
    phone: () => (
        <>
            <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
            <path d="M11 18.5h2" />
        </>
    ),
    alert: () => (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5M12 16.5h.01" />
        </>
    ),
    signout: () => <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9" />,
    back: () => <path d="m15 18-6-6 6-6" />,
    check: () => <path d="m5 12.5 4.5 4.5L19 7.5" />,
    close: () => <path d="M6 6l12 12M18 6 6 18" />,
    chevron: () => <path d="m6 9 6 6 6-6" />,
    user: () => (
        <>
            <circle cx="12" cy="8.5" r="3.5" />
            <path d="M5 20a7 7 0 0 1 14 0" />
        </>
    ),
    apps: () => (
        <>
            <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
            <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
            <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
            <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
        </>
    ),
    camera: () => (
        <>
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
            <circle cx="12" cy="13" r="3.5" />
        </>
    ),
    info: () => (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5.5M12 7.5h.01" />
        </>
    ),
    help: () => (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17h.01" />
        </>
    ),
    terms: () => (
        <>
            <path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z" />
            <path d="M14 3v5h5M9 13h6M9 16.5h4" />
        </>
    ),
    compass: () => (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="m15.5 8.5-2 5-5 2 2-5z" />
        </>
    ),
    privacy: () => (
        <>
            <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
            <circle cx="12" cy="12" r="3" />
        </>
    ),
    sliders: () => (
        <>
            <path d="M4 6h4m4 0h8M4 12h10m4 0h2M4 18h6m4 0h6" />
            <circle cx="10" cy="6" r="2" />
            <circle cx="16" cy="12" r="2" />
            <circle cx="12" cy="18" r="2" />
        </>
    ),
    moon: () => <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
    sun: () => (
        <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </>
    ),
};

const ICON_MAP = new Map<IconName, () => ComponentChildren>(
    Object.entries(ICONS) as [IconName, () => ComponentChildren][],
);

export function Icon({ name }: { name: IconName }) {
    return (
        <svg class={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true">
            {ICON_MAP.get(name)?.()}
        </svg>
    );
}

interface SvgNode {
    tag: string;
    attrs: Record<string, string>;
    children: SvgNode[];
}

function toSvgNode(el: Element): SvgNode {
    const attrs: Record<string, string> = {};
    for (const { name, value } of el.attributes) attrs[name] = value;
    return {
        tag: el.tagName,
        attrs,
        children: [...el.children].map(toSvgNode),
    };
}

let cachedLogo: SvgNode | undefined;
function parsedLogo(): SvgNode {
    if (!cachedLogo) {
        const doc = new DOMParser().parseFromString(logo, "image/svg+xml");
        cachedLogo = toSvgNode(doc.documentElement);
    }
    return cachedLogo;
}

function renderSvg(node: SvgNode): ComponentChildren {
    return h(node.tag, node.attrs, ...node.children.map(renderSvg));
}

export function MarkSvg() {
    return (
        <span class="logo" aria-hidden="true">
            {renderSvg(parsedLogo())}
        </span>
    );
}

export function Mark() {
    return (
        <div class="mark" role="img" aria-label="Mistwood">
            <MarkSvg />
        </div>
    );
}
