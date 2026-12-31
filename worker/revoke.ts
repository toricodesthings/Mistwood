import { sql, type SQL } from "drizzle-orm";
import { APPS, type MistwoodApp } from "../src/apps";
import { sessionUser } from "./auth-proxy";
import { db } from "./db/client";
import type { Env } from "./env";
import { eraseUrlFor, postAppWebhook, revokeUrlFor, secretFor } from "./lib/app-webhook";
import { checkOriginAndRate } from "./lib/gate";
import { isUuid, parseJson, readBoundedBody, reply } from "./lib/http";

export { eraseUrlFor, secretFor };

const REVOKE_TIMEOUT_MS = 5_000;
const MAX_BODY_BYTES = 1_024;

export type RevokeReason = "disconnected" | "signed_out";

interface RevokeResult {
    app: string;
    ok: boolean;
    status: number | "missing_config" | "network_error";
}

async function revokeApp(env: Env, app: MistwoodApp, sub: string): Promise<RevokeResult> {
    const reason: RevokeReason = "disconnected";
    const secret = secretFor(env, app);
    const url = revokeUrlFor(env, app);
    if (!url || !secret) {
        console.warn({ event: "revoke_skipped", app: app.id, hasUrl: Boolean(url), hasSecret: Boolean(secret) });
        return { app: app.id, ok: false, status: "missing_config" };
    }
    try {
        const res = await postAppWebhook(env, url, secret, { sub, reason }, REVOKE_TIMEOUT_MS);
        if (!res.ok) console.warn({ event: "revoke_failed", app: app.id, url, status: res.status });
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

// Ends the tokens at the issuer: a stolen refresh token stops working even if the app never checks with its own backend.
async function endTokens(databaseUrl: string, query: SQL): Promise<boolean> {
    try {
        await db(databaseUrl).execute(query);
        return true;
    } catch {
        // The driver's error message repeats the parameters (user ID), so it is never logged.
        console.warn({ event: "revoke_tokens_error" });
        return false;
    }
}

// Removing a device: its tokens in every app, and no other device's. Apps aren't told, because they would end them all.
async function signOutDevice(databaseUrl: string, sub: string, sessionId: unknown): Promise<Response> {
    if (!isUuid(sessionId)) return reply(400);
    const ended = await endTokens(
        databaseUrl,
        sql`select public.revoke_session_tokens(${sub}::uuid, ${sessionId}::uuid)`,
    );
    return reply(ended ? 200 : 502);
}

async function disconnect(env: Env, sub: string, appId: string | undefined): Promise<Response> {
    const targets = APPS.filter((app) => app.eraseUrl && (!appId || app.id === appId));
    // An app outside the registry is listed under its client ID, so that ID is what it holds tokens under.
    const clientIds = appId
        ? (APPS.find((app) => app.id === appId)?.clientIds ?? [appId])
        : APPS.flatMap((app) => app.clientIds);
    const [tokensEnded, results] = await Promise.all([
        endTokens(
            env.DATABASE_URL!,
            sql`select public.revoke_oauth_tokens(${sub}::uuid, ${sql.param(clientIds)}::text[])`,
        ),
        Promise.all(targets.map((app) => revokeApp(env, app, sub))),
    ]);
    return reply(tokensEnded && results.every((r) => r.ok) ? 200 : 502, { results });
}

function revoke(env: Env, sub: string, current: string | undefined, body: Record<string, unknown> | undefined) {
    if (body?.reason === "disconnected") {
        return disconnect(env, sub, typeof body.appId === "string" ? body.appId : undefined);
    }
    return signOutDevice(env.DATABASE_URL!, sub, body?.sessionId === undefined ? current : body.sessionId);
}

export async function revokeApps(request: Request, env: Env): Promise<Response> {
    const gate = await checkOriginAndRate(request, env.AUTH_LIMITER, Boolean(env.DATABASE_URL));
    if (gate instanceof Response) return gate;

    const { user, session, status } = await sessionUser(request, env, gate.origin);
    if (!user?.id) {
        console.warn({ event: "revoke_unauthenticated", status });
        // 401 lets the page sign out anyway, so it must mean "no session", never "couldn't ask".
        return reply(status === 200 || status === 401 ? 401 : 502);
    }

    const raw = await readBoundedBody(request, MAX_BODY_BYTES);
    return raw ? revoke(env, user.id, session?.id, parseJson(raw)) : reply(413);
}
