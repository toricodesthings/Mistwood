import { APPS, type MistwoodApp } from "../src/apps";
import { NO_STORE, sessionUser, tooManyTries } from "./auth-proxy";
import type { Env } from "./env";

const REVOKE_TIMEOUT_MS = 5_000;

export type RevokeReason = "disconnected" | "signed_out";

export const secretFor = (env: Env, app: MistwoodApp) => env[`ERASE_SECRET_${app.id.toUpperCase()}`]?.trim();

export const eraseUrlFor = (env: Env, app: MistwoodApp) =>
    (env[`ERASE_URL_${app.id.toUpperCase()}`] ?? app.eraseUrl)?.trim().replace(/\/+$/, "");

function revokeUrlFor(env: Env, app: MistwoodApp): string | undefined {
    const explicit = env[`REVOKE_URL_${app.id.toUpperCase()}`]?.trim().replace(/\/+$/, "");
    if (explicit) return explicit;
    const erase = eraseUrlFor(env, app);
    return erase?.endsWith("/erase") ? `${erase.slice(0, -"/erase".length)}/revoke` : undefined;
}

interface RevokeResult {
    app: string;
    ok: boolean;
    status: number | "missing_config" | "network_error";
}

async function revokeApp(env: Env, app: MistwoodApp, sub: string, reason: RevokeReason): Promise<RevokeResult> {
    const secret = secretFor(env, app);
    const url = revokeUrlFor(env, app);
    if (!url || !secret) {
        console.warn({ event: "revoke_skipped", app: app.id, hasUrl: Boolean(url), hasSecret: Boolean(secret) });
        return { app: app.id, ok: false, status: "missing_config" };
    }
    try {
        const res = await fetch(url, {
            method: "POST",
            headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
            body: JSON.stringify({ sub, reason }),
            signal: AbortSignal.timeout(REVOKE_TIMEOUT_MS),
        });
        if (!res.ok) {
            console.warn({ event: "revoke_failed", app: app.id, url, status: res.status });
        }
        return { app: app.id, ok: res.ok, status: res.status };
    } catch (err) {
        console.warn({
            event: "revoke_error",
            app: app.id,
            url,
            message: err instanceof Error ? err.message : String(err),
        });
        return { app: app.id, ok: false, status: "network_error" };
    }
}

export async function revokeApps(request: Request, env: Env): Promise<Response> {
    const origin = new URL(request.url).origin;
    if (request.headers.get("origin") !== origin) {
        return new Response(null, { status: 403, headers: NO_STORE });
    }

    const limit = await env.AUTH_LIMITER?.limit({
        key: request.headers.get("cf-connecting-ip") ?? "unknown",
    });
    if (limit && !limit.success) return tooManyTries();

    const { user, status } = await sessionUser(request, env, origin);
    if (!user?.id) {
        console.warn({ event: "revoke_unauthenticated", status });
        return new Response(null, { status: 401, headers: NO_STORE });
    }

    const body = (await request.json().catch(() => null)) as { appId?: unknown; reason?: unknown } | null;
    const reason: RevokeReason = body?.reason === "disconnected" ? "disconnected" : "signed_out";
    const appId = typeof body?.appId === "string" ? body.appId : undefined;

    const targets = appId ? APPS.filter((app) => app.id === appId && app.eraseUrl) : APPS.filter((app) => app.eraseUrl);

    const results = await Promise.all(targets.map((app) => revokeApp(env, app, user.id!, reason)));
    return Response.json({ results }, { status: results.every((r) => r.ok) ? 200 : 502, headers: NO_STORE });
}
