import cadenceLogo from "./assets/cadence.png";

export interface MistwoodApp {
    id: string;
    name: string;
    color: [night: string, dawn: string];
    logo?: string;
    /** Every Neon branch's client ID for this app; IDs differ between production and dev. */
    clientIds: string[];
    resource: string;
    eraseUrl?: string;
}

const FALLBACK_COLOR: [string, string] = ["#9fb0b4", "#56646e"];

export const APPS: MistwoodApp[] = [
    {
        id: "check",
        name: "Mistwood check",
        color: ["#9fb0b4", "#56646e"],
        clientIds: ["jTwQTnwFsIpjKhVoIxIfFliLVRxRFmbe"],
        resource: "https://check.mistwood.app",
    },
    {
        id: "cadence",
        name: "Cadence",
        color: ["#e8a44a", "#964200"],
        logo: cadenceLogo,
        clientIds: [
            "VXEfpLaTzgDAuZrNPJbJCnENPAbkgMat",
            "xrtbTNZiUxWqaXdgwVQieepoKKkMEUNw",
            "VEoJnyBsqaYHBpHGgdXHkOzeZqMqqlBH",
            "VbnRwQawCjRymZjueMKpElMEIdeTOlfk",
        ],
        resource: "https://api.cadenceapp.cloud",
        eraseUrl: "https://api.cadenceapp.cloud/api/v1/mistwood/erase",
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
