export const PICTURE_PATH = "/api/picture/";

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
    // Counted as it arrives: a body without content-length must not be buffered whole first.
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array<ArrayBuffer>>) {
        size += chunk.byteLength;
        if (size > maxBytes) return undefined;
        chunks.push(chunk);
    }
    return new Blob(chunks).arrayBuffer();
}

export function parseJson(body: ArrayBuffer): Record<string, unknown> | undefined {
    try {
        const value: unknown = JSON.parse(new TextDecoder().decode(body));
        return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;
    } catch {
        return undefined;
    }
}

export const isUuid = (value: unknown): value is string =>
    typeof value === "string" && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value);
