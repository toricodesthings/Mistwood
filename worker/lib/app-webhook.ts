import type { MistwoodApp } from "../../src/apps";
import type { Env } from "../env";

const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

function trimTrailingSlashes(value: string): string {
    let end = value.length;
    while (end > 0 && value[end - 1] === "/") end -= 1;
    return value.slice(0, end);
}

export const secretFor = (env: Env, app: MistwoodApp): string | undefined =>
    env[`ERASE_SECRET_${app.id.toUpperCase()}`]?.trim();

export const eraseUrlFor = (env: Env, app: MistwoodApp): string | undefined => {
    const raw = (env[`ERASE_URL_${app.id.toUpperCase()}`] ?? app.eraseUrl)?.trim();
    return raw === undefined ? undefined : trimTrailingSlashes(raw);
};

export function revokeUrlFor(env: Env, app: MistwoodApp): string | undefined {
    const raw = env[`REVOKE_URL_${app.id.toUpperCase()}`]?.trim();
    if (raw) return trimTrailingSlashes(raw);
    const erase = eraseUrlFor(env, app);
    return erase?.endsWith("/erase") ? `${erase.slice(0, -"/erase".length)}/revoke` : undefined;
}

export function postAppWebhook(url: string, secret: string, payload: object, timeoutMs: number): Promise<Response> {
    const parsed = new URL(url);
    if (ALLOWED_PROTOCOLS.has(parsed.protocol)) {
        return fetch(parsed.href, {
            method: "POST",
            headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(timeoutMs),
        });
    }
    return Promise.reject(new Error("Invalid webhook URL"));
}
