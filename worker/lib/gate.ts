import type { Env } from "../env";
import { clientIp, reply, sameOrigin, tooManyTries } from "./http";

export async function checkOriginAndRate(
    request: Request,
    limiter?: Env["AUTH_LIMITER"],
    ready = true,
): Promise<{ origin: string } | Response> {
    if (!ready) return reply(503);
    const origin = new URL(request.url).origin;
    if (!sameOrigin(request, origin)) return reply(403);

    const limit = await limiter?.limit({ key: clientIp(request) });
    if (limit && !limit.success) return tooManyTries();

    return { origin };
}
