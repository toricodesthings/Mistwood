// Adapted from Cadence apps/backend account.route.ts (verifyPresence OTP branch, deleteAuthUser).
import { APPS, type MistwoodApp } from "../src/apps";
import { NO_STORE, neonCookies, sessionUser, tooManyTries } from "./auth-proxy";
import type { Env } from "./env";

const ERASE_TIMEOUT_MS = 10_000;

const reply = (status: number, body?: object) =>
    body ? Response.json(body, { status, headers: NO_STORE }) : new Response(null, { status, headers: NO_STORE });

async function eraseApp(env: Env, app: MistwoodApp, sub: string): Promise<boolean> {
    const secret = env[`ERASE_SECRET_${app.id.toUpperCase()}`]?.trim();
    const url = (env[`ERASE_URL_${app.id.toUpperCase()}`] ?? app.eraseUrl)?.trim();
    if (!url || !secret) return false;
    try {
        const res = await fetch(url, {
            method: "POST",
            headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
            body: JSON.stringify({ sub }),
            signal: AbortSignal.timeout(ERASE_TIMEOUT_MS),
        });
        return res.ok;
    } catch {
        return false;
    }
}

function expiredCookies(request: Request): Headers {
    const headers = new Headers(NO_STORE);
    for (const cookie of neonCookies(request)) {
        headers.append("set-cookie", `${cookie.split("=")[0]}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax`);
    }
    return headers;
}

export async function deleteAccount(request: Request, env: Env): Promise<Response> {
    const { NEON_API_KEY, NEON_PROJECT_ID, NEON_BRANCH_ID } = env;
    if (!NEON_API_KEY || !NEON_PROJECT_ID || !NEON_BRANCH_ID) return reply(503);

    const origin = new URL(request.url).origin;
    if (request.headers.get("origin") !== origin) return reply(403);

    const limit = await env.AUTH_SENSITIVE_LIMITER?.limit({
        key: request.headers.get("cf-connecting-ip") ?? "unknown",
    });
    if (limit && !limit.success) return tooManyTries();

    const { user } = await sessionUser(request, env, origin);
    if (!user?.id || !user.email) return reply(401);

    const otp = ((await request.json().catch(() => null)) as { otp?: unknown } | null)?.otp;
    const check =
        typeof otp === "string"
            ? await fetch(`${env.NEON_AUTH_BASE_URL.replace(/\/$/, "")}/email-otp/check-verification-otp`, {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ email: user.email, type: "sign-in", otp }),
                  signal: AbortSignal.timeout(ERASE_TIMEOUT_MS),
              }).catch(() => undefined)
            : undefined;
    if (!check?.ok || ((await check.json().catch(() => null)) as { success?: boolean } | null)?.success !== true) {
        return reply(403);
    }

    const erasing = APPS.filter((app) => app.eraseUrl);
    const results = await Promise.all(erasing.map((app) => eraseApp(env, app, user.id!)));
    const failed = erasing.filter((_, index) => !results[index]).map((app) => app.name);
    if (failed.length > 0) return reply(502, { failed });

    const removed = await fetch(
        `https://console.neon.tech/api/v2/projects/${encodeURIComponent(NEON_PROJECT_ID)}/branches/${encodeURIComponent(NEON_BRANCH_ID)}/auth/users/${encodeURIComponent(user.id)}`,
        {
            method: "DELETE",
            headers: { authorization: `Bearer ${NEON_API_KEY}` },
            signal: AbortSignal.timeout(ERASE_TIMEOUT_MS),
        },
    ).catch(() => undefined);
    if (!removed || (!removed.ok && removed.status !== 404)) return reply(502, { failed: [] });

    return new Response(null, { status: 204, headers: expiredCookies(request) });
}
