import { eq, sql } from "drizzle-orm";
import { sessionUser } from "./auth-proxy";
import { db } from "./db/client";
import { profilePicture } from "./db/schema";
import type { Env } from "./env";
import { checkOriginAndRate } from "./lib/gate";
import { readBoundedBody, reply } from "./lib/http";

export const PICTURE_PATH = "/api/picture/";
export const MAX_PICTURE_BYTES = 65_536;
const USER_ID = /^[\w-]{1,64}$/;

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

export const isWebp = (bytes: Uint8Array) =>
    bytes.length > 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP";

function checkPictureHeaders(request: Request): Response | undefined {
    if (request.headers.get("content-type") !== "image/webp") return reply(415);
    const declared = Number(request.headers.get("content-length"));
    if (!declared) return reply(411);
    if (declared > MAX_PICTURE_BYTES) return reply(413);
    return undefined;
}

async function upsertPicture(databaseUrl: string, userId: string, bytes: Uint8Array): Promise<Date> {
    const [row] = await db(databaseUrl)
        .insert(profilePicture)
        .values({ userId, webp: bytes })
        .onConflictDoUpdate({ target: profilePicture.userId, set: { webp: bytes, updatedAt: sql`now()` } })
        .returning({ updatedAt: profilePicture.updatedAt });
    return row.updatedAt;
}

export async function savePicture(request: Request, env: Env): Promise<Response> {
    const gate = await checkOriginAndRate(request, env.AUTH_LIMITER, Boolean(env.DATABASE_URL));
    if (gate instanceof Response) return gate;

    const headerError = checkPictureHeaders(request);
    if (headerError) return headerError;

    const { user, status } = await sessionUser(request, env, gate.origin);
    if (!user?.id) return reply(status === "network_error" ? 502 : 401);

    const raw = await readBoundedBody(request, MAX_PICTURE_BYTES);
    if (!raw) return reply(413);
    const bytes = new Uint8Array(raw);
    if (!isWebp(bytes)) return reply(400);

    const updatedAt = await upsertPicture(env.DATABASE_URL!, user.id, bytes);
    return reply(200, { url: `${gate.origin}${PICTURE_PATH}${user.id}?v=${updatedAt.getTime()}` });
}

// Public on purpose: every connected app shows this picture from its own origin.
export async function servePicture(url: URL, env: Env): Promise<Response> {
    const id = url.pathname.slice(PICTURE_PATH.length);
    if (!env.DATABASE_URL || !USER_ID.test(id)) return reply(404);
    // Read back as base64: Workers have no Buffer for the driver's bytea parser.
    const rows = await db(env.DATABASE_URL)
        .select({ b64: sql<string>`encode(${profilePicture.webp}, 'base64')` })
        .from(profilePicture)
        .where(eq(sql`${profilePicture.userId}::text`, id));
    const row = rows.at(0);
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
