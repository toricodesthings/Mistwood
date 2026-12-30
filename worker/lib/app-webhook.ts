import type { MistwoodApp } from "../../src/apps";
import type { Env } from "../env";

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

export function postAppWebhook(
    env: Env,
    url: string,
    secret: string,
    payload: object,
    timeoutMs: number,
): Promise<Response> {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || (env.DEV_MODE === "on" && parsed.protocol === "http:")) {
        return fetch(parsed.href, {
            method: "POST",
            headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(timeoutMs),
            // A followed redirect can turn the POST into a GET whose 200 would count as "erased".
            redirect: "manual",
        });
    }
    return Promise.reject(new Error("Invalid webhook URL"));
}
