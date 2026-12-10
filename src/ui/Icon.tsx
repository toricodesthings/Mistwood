import type { JSX } from "preact";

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
    | "signout";

function paths(name: IconName): JSX.Element {
    switch (name) {
        case "mail":
            return (
                <>
                    <rect x="3" y="5" width="18" height="14" rx="2.5" />
                    <path d="m3.5 7 8.5 6 8.5-6" />
                </>
            );
        case "github":
            return (
                <>
                    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65S8.93 17.38 9 18v4" />
                    <path d="M9 18c-4.51 2-5-2-7-2" />
                </>
            );
        case "google":
            return <path d="M20.5 12h-8.5M20.5 12a8.5 8.5 0 1 1-2.5-6" />;
        case "idcard":
            return (
                <>
                    <rect x="3" y="5" width="18" height="14" rx="2.5" />
                    <circle cx="9" cy="11" r="2.2" />
                    <path d="M5.8 16.2a3.6 3.6 0 0 1 6.4 0M14.5 10h3.5M14.5 13.5h2.5" />
                </>
            );
        case "refresh":
            return (
                <>
                    <path d="M20 11a8 8 0 0 0-14.8-3.6M4 4v4h4" />
                    <path d="M4 13a8 8 0 0 0 14.8 3.6M20 20v-4h-4" />
                </>
            );
        case "monitor":
            return (
                <>
                    <rect x="3" y="4.5" width="18" height="12" rx="2" />
                    <path d="M8.5 20h7M12 16.5V20" />
                </>
            );
        case "phone":
            return (
                <>
                    <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
                    <path d="M11 18.5h2" />
                </>
            );
        case "alert":
            return (
                <>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7.5v5.5M12 16.5h.01" />
                </>
            );
        case "signout":
            return <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9" />;
        case "back":
            return <path d="m15 18-6-6 6-6" />;
        case "check":
            return <path d="m5 12.5 4.5 4.5L19 7.5" />;
        case "close":
            return <path d="M6 6l12 12M18 6 6 18" />;
        case "chevron":
            return <path d="m6 9 6 6 6-6" />;
        case "user":
            return (
                <>
                    <circle cx="12" cy="8.5" r="3.5" />
                    <path d="M5 20a7 7 0 0 1 14 0" />
                </>
            );
        case "apps":
            return (
                <>
                    <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
                    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
                    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
                    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
                </>
            );
        case "camera":
            return (
                <>
                    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
                    <circle cx="12" cy="13" r="3.5" />
                </>
            );
        case "info":
            return (
                <>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 11v5.5M12 7.5h.01" />
                </>
            );
        case "help":
            return (
                <>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17h.01" />
                </>
            );
        case "terms":
            return (
                <>
                    <path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z" />
                    <path d="M14 3v5h5M9 13h6M9 16.5h4" />
                </>
            );
        case "compass":
            return (
                <>
                    <circle cx="12" cy="12" r="9" />
                    <path d="m15.5 8.5-2 5-5 2 2-5z" />
                </>
            );
        case "privacy":
            return (
                <>
                    <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                    <circle cx="12" cy="12" r="3" />
                </>
            );
    }
}

export function Icon({ name }: { name: IconName }) {
    return (
        <svg class={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true">
            {paths(name)}
        </svg>
    );
}

export function MarkSvg() {
    return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
            <path
                d="M13 4.5Q10 9 7.8 11.6Q13 13.2 18.2 11.6Q16 9 13 4.5Z M13 8.8Q9 13.6 6.4 16.6Q13 18.6 19.6 16.6Q17 13.6 13 8.8Z M13 13.2Q8 18.6 4.8 22Q13 24.4 21.2 22Q18 18.6 13 13.2Z"
                fill="currentColor"
            />
            <rect x="11.9" y="22.6" width="2.2" height="3.6" rx="1" fill="currentColor" />
            <path class="moon-dot" d="M25.6 3.6a4.6 4.6 0 1 0 3.2 7.6a3.6 3.6 0 1 1 -3.2 -7.6Z" fill="currentColor" />
            <path
                d="M3 28.4c3.6-1.4 6.8.6 10.2-.4s7-1.4 10.4 0 5.4.6 5.4.6"
                stroke="currentColor"
                stroke-width="1.6"
                fill="none"
                stroke-linecap="round"
                opacity=".55"
            />
        </svg>
    );
}

export function Mark() {
    return (
        <div class="mark" role="img" aria-label="Mistwood">
            <MarkSvg />
        </div>
    );
}
