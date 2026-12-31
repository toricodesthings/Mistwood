import cadenceLogo from "./assets/cadence-logo.svg";
import mistwoodLogo from "./assets/mistwood-logo.svg";
import wispLogo from "./assets/wisp-logo.svg";

export interface MistwoodApp {
    id: string;
    name: string;
    color: [night: string, dawn: string];
    logo?: string;
    /** Every Neon branch's client ID for this app; IDs differ between production and dev. */
    clientIds: string[];
    resource: string;
    eraseUrl?: string;
    /** Listed on Connected apps even before you let it in. */
    listed?: boolean;
    /** Starts the app's own sign-in, which leads to the allow screen and creates the account there. */
    tryUrl?: string;
    /** Fixed 127.0.0.1 ports of a desktop app that has no backend to return through. */
    loopbackPorts?: number[];
}

const FALLBACK_COLOR: [string, string] = ["#9fb0b4", "#56646e"];

export const APPS: MistwoodApp[] = [
    {
        id: "check",
        name: "Mistwood check test",
        color: ["#9fb0b4", "#56646e"],
        logo: mistwoodLogo,
        clientIds: ["jTwQTnwFsIpjKhVoIxIfFliLVRxRFmbe"],
        resource: "https://check.mistwood.app",
    },
    {
        id: "cadence",
        name: "Cadence",
        color: ["#e8a44a", "#964200"],
        logo: cadenceLogo,
        listed: true,
        tryUrl: "https://dashboard.cadenceapp.cloud/api/v1/session/sign-in",
        clientIds: [
            "VXEfpLaTzgDAuZrNPJbJCnENPAbkgMat",
            "xrtbTNZiUxWqaXdgwVQieepoKKkMEUNw",
            "VEoJnyBsqaYHBpHGgdXHkOzeZqMqqlBH",
            "VbnRwQawCjRymZjueMKpElMEIdeTOlfk",
        ],
        resource: "https://api.cadenceapp.cloud",
        eraseUrl: "https://api.cadenceapp.cloud/api/v1/mistwood/erase",
    },
    {
        id: "wisp",
        name: "Wisp",
        color: ["#c8daf5", "#4a5f85"],
        logo: wispLogo,
        listed: true,
        clientIds: ["OWlCiKRfyGvLbSjLRZpCutcvUmcEMnaU", "eZsptIpDemHUMTQtEHazaoXzhUTkUiSJ"],
        resource: "https://wisp.mistwood.link",
        loopbackPorts: [47831, 47832],
    },
];

export function appForClient(clientId: string | null | undefined): MistwoodApp | undefined {
    return clientId ? APPS.find((app) => app.clientIds.includes(clientId)) : undefined;
}

export interface ConnectedApp {
    key: string;
    name: string;
    color: [night: string, dawn: string];
    logo?: string;
    consentIds: string[];
    tryUrl?: string;
}

/** One row per app, so an app with several clients (web and desktop) shows once and disconnects everywhere. */
export function connectedApps(consents: { id: string; clientId: string }[]): ConnectedApp[] {
    const byApp = new Map<string, ConnectedApp>();
    for (const { id, clientId } of consents) {
        const app = appForClient(clientId);
        const key = app?.id ?? clientId;
        const entry = byApp.get(key) ?? {
            key,
            name: app?.name ?? "An app",
            color: app?.color ?? FALLBACK_COLOR,
            logo: app?.logo,
            consentIds: [],
        };
        entry.consentIds.push(id);
        byApp.set(key, entry);
    }
    return [...byApp.values()];
}

/** Listed apps first, connected or not (no consents), then any other connected app. */
export function appRows(connected: ConnectedApp[]): ConnectedApp[] {
    const listed = APPS.filter((app) => app.listed).map(
        (app) =>
            connected.find((c) => c.key === app.id) ?? {
                key: app.id,
                name: app.name,
                color: app.color,
                logo: app.logo,
                consentIds: [],
                tryUrl: app.tryUrl,
            },
    );
    return [...listed, ...connected.filter((c) => !listed.some((l) => l.key === c.key))];
}
