import { eq, sql } from "drizzle-orm";
import { NO_STORE, sessionUser, tooManyTries } from "./auth-proxy";
import { db } from "./db/client";
import { profilePicture } from "./db/schema";
import type { Env } from "./env";

export const PICTURE_PATH = "/api/picture/";
export const MAX_PICTURE_BYTES = 65_536;
const USER_ID = /^[\w-]{1,64}$/;

const reply = (status: number, body?: object) =>
    body ? Response.json(body, { status, headers: NO_STORE }) : new Response(null, { status, headers: NO_STORE });

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

export const isWebp = (bytes: Uint8Array) =>
    bytes.length > 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP";

export async function savePicture(request: Request, env: Env): Promise<Response> {
    if (!env.DATABASE_URL) return reply(503);
    const origin = new URL(request.url).origin;
    if (request.headers.get("origin") !== origin) return reply(403);

    const limit = await env.AUTH_LIMITER?.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
    if (limit && !limit.success) return tooManyTries();

    if (request.headers.get("content-type") !== "image/webp") return reply(415);
    const declared = Number(request.headers.get("content-length"));
    if (!declared) return reply(411);
    if (declared > MAX_PICTURE_BYTES) return reply(413);

    const { user, status } = await sessionUser(request, env, origin);
    if (!user?.id) return reply(status === "network_error" ? 502 : 401);

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > MAX_PICTURE_BYTES) return reply(413);
    if (!isWebp(bytes)) return reply(400);

    const [row] = await db(env.DATABASE_URL)
        .insert(profilePicture)
        .values({ userId: user.id, webp: bytes })
        .onConflictDoUpdate({ target: profilePicture.userId, set: { webp: bytes, updatedAt: sql`now()` } })
        .returning({ updatedAt: profilePicture.updatedAt });
    return reply(200, { url: `${origin}${PICTURE_PATH}${user.id}?v=${row.updatedAt.getTime()}` });
}

// Public on purpose: every connected app shows this picture from its own origin.
export async function servePicture(url: URL, env: Env): Promise<Response> {
    const id = url.pathname.slice(PICTURE_PATH.length);
    if (!env.DATABASE_URL || !USER_ID.test(id)) return reply(404);
    // Read back as base64: Workers have no Buffer for the driver's bytea parser.
    const [row] = await db(env.DATABASE_URL)
        .select({ b64: sql<string>`encode(${profilePicture.webp}, 'base64')` })
        .from(profilePicture)
        .where(eq(sql`${profilePicture.userId}::text`, id));
    if (!row) return reply(404);
    return new Response(
        Uint8Array.from(atob(row.b64), (c) => c.charCodeAt(0)),
        {
            headers: {
                "content-type": "image/webp",
                // ?v= changes with every upload, so a versioned URL never goes stale.
                "cache-control": url.searchParams.has("v")
                    ? "public, max-age=31536000, immutable"
                    : "public, max-age=300",
                "cross-origin-resource-policy": "cross-origin",
                "x-content-type-options": "nosniff",
            },
        },
    );
}
