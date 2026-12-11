export const NO_STORE = { "cache-control": "no-store", "x-content-type-options": "nosniff" };

export const reply = (status: number, body?: object): Response =>
    body ? Response.json(body, { status, headers: NO_STORE }) : new Response(null, { status, headers: NO_STORE });

export function tooManyTries(): Response {
    return Response.json(
        { code: "RATE_LIMITED", message: "Too many tries. Wait a minute and try again." },
        { status: 429, headers: { "retry-after": "60", ...NO_STORE } },
    );
}

export const clientIp = (request: Request): string => request.headers.get("cf-connecting-ip") ?? "unknown";

export const sameOrigin = (request: Request, origin: string): boolean => request.headers.get("origin") === origin;

export async function readBoundedBody(request: Request, maxBytes: number): Promise<ArrayBuffer | undefined> {
    const declared = Number(request.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) return undefined;
    const body = await request.arrayBuffer();
    return body.byteLength <= maxBytes ? body : undefined;
}
