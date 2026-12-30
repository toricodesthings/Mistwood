// Adapted from Cadence apps/backend account.route.ts (verifyPresence OTP branch, deleteAuthUser).
import { APPS, type MistwoodApp } from "../src/apps";
import { neonCookies, sessionUser } from "./auth-proxy";
import type { Env } from "./env";
import { eraseUrlFor, postAppWebhook, secretFor } from "./lib/app-webhook";
import { checkOriginAndRate } from "./lib/gate";
import { NO_STORE, parseJson, readBoundedBody, reply } from "./lib/http";

const ERASE_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 1_024;

async function eraseApp(env: Env, app: MistwoodApp, sub: string): Promise<boolean> {
    const secret = secretFor(env, app);
    const url = eraseUrlFor(env, app);
    if (!url || !secret) return false;
    try {
        return (await postAppWebhook(env, url, secret, { sub }, ERASE_TIMEOUT_MS)).ok;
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

async function verifyDeleteOtp(env: Env, email: string, otp: unknown): Promise<boolean> {
    if (typeof otp !== "string") return false;
    const check = await fetch(`${env.NEON_AUTH_BASE_URL}/email-otp/check-verification-otp`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, type: "sign-in", otp }),
        signal: AbortSignal.timeout(ERASE_TIMEOUT_MS),
    }).catch(() => undefined);
    if (!check?.ok) return false;
    return ((await check.json().catch(() => null)) as { success?: boolean } | null)?.success === true;
}

const ALLOWED_NEON_HOSTS = new Set(["console.neon.tech"]);

async function deleteNeonUser(env: Env, userId: string): Promise<boolean> {
    const url = new URL(
        `https://console.neon.tech/api/v2/projects/${encodeURIComponent(env.NEON_PROJECT_ID!)}/branches/${encodeURIComponent(env.NEON_BRANCH_ID!)}/auth/users/${encodeURIComponent(userId)}`,
    );
    if (ALLOWED_NEON_HOSTS.has(url.hostname)) {
        const removed = await fetch(url.href, {
            method: "DELETE",
            headers: { authorization: `Bearer ${env.NEON_API_KEY!}` },
            signal: AbortSignal.timeout(ERASE_TIMEOUT_MS),
        }).catch(() => undefined);
        return Boolean(removed && (removed.ok || removed.status === 404));
    }
    return false;
}

const hasNeonConfig = (env: Env) => Boolean(env.NEON_API_KEY && env.NEON_PROJECT_ID && env.NEON_BRANCH_ID);

export async function deleteAccount(request: Request, env: Env): Promise<Response> {
    const gate = await checkOriginAndRate(request, env.AUTH_SENSITIVE_LIMITER, hasNeonConfig(env));
    if (gate instanceof Response) return gate;

    const { user } = await sessionUser(request, env, gate.origin);
    if (!user?.id || !user.email) return reply(401);
    const raw = await readBoundedBody(request, MAX_BODY_BYTES);
    if (!raw) return reply(413);
    if (!(await verifyDeleteOtp(env, user.email, parseJson(raw)?.otp))) return reply(403);

    const erasing = APPS.filter((app) => app.eraseUrl);
    const results = await Promise.all(erasing.map((app) => eraseApp(env, app, user.id!)));
    const failed = erasing.filter((_, index) => !results[index]).map((app) => app.name);
    if (failed.length > 0) return reply(502, { failed });

    if (!(await deleteNeonUser(env, user.id))) return reply(502, { failed: [] });
    return new Response(null, { status: 204, headers: expiredCookies(request) });
}
