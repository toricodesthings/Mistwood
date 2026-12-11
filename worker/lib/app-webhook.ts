import type { MistwoodApp } from "../../src/apps";
import type { Env } from "../env";

export const secretFor = (env: Env, app: MistwoodApp): string | undefined =>
    env[`ERASE_SECRET_${app.id.toUpperCase()}`]?.trim();

export const eraseUrlFor = (env: Env, app: MistwoodApp): string | undefined =>
    (env[`ERASE_URL_${app.id.toUpperCase()}`] ?? app.eraseUrl)?.trim().replace(/\/+$/, "");

export function revokeUrlFor(env: Env, app: MistwoodApp): string | undefined {
    const explicit = env[`REVOKE_URL_${app.id.toUpperCase()}`]?.trim().replace(/\/+$/, "");
    if (explicit) return explicit;
    const erase = eraseUrlFor(env, app);
    return erase?.endsWith("/erase") ? `${erase.slice(0, -"/erase".length)}/revoke` : undefined;
}

export function postAppWebhook(url: string, secret: string, payload: object, timeoutMs: number): Promise<Response> {
    return fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
    });
}
