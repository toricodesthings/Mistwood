import type { Env } from "../env";
import { clientIp, reply, sameOrigin, tooManyTries } from "./http";

export async function checkOriginAndRate(
    request: Request,
    limiter?: Env["AUTH_LIMITER"],
): Promise<{ origin: string } | Response> {
    const origin = new URL(request.url).origin;
    if (!sameOrigin(request, origin)) return reply(403);

    const limit = await limiter?.limit({ key: clientIp(request) });
    if (limit && !limit.success) return tooManyTries();

    return { origin };
}
