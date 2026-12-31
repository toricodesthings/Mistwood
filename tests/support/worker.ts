import { vi } from "vitest";
import type { Env } from "../../worker/env";

export const ORIGIN = "https://account.test";
export const NEON = "https://auth.test/accounts/auth";
export const DATABASE_URL = "postgres://worker:test@ep-test.db.test/app";
export const DATABASE = "https://api.db.test/sql";
export const COOKIE = "__Secure-neon-auth.session_token=abc";

export const makeEnv = (overrides: Record<string, unknown> = {}): Env =>
    ({
        ASSETS: { fetch: vi.fn().mockResolvedValue(new Response("page")), connect: vi.fn() },
        NEON_AUTH_BASE_URL: NEON,
        NEON_API_KEY: "neon-key",
        NEON_PROJECT_ID: "proj",
        NEON_BRANCH_ID: "br",
        ERASE_SECRET_ALPHA: "alpha-secret",
        ERASE_SECRET_BETA: "beta-secret",
        ...overrides,
    }) as unknown as Env;

export const limiter = (success: boolean) => ({
    limit: vi.fn<(options: { key: string }) => Promise<{ success: boolean }>>(async () => ({ success })),
});

export const get = (path: string, headers: Record<string, string> = {}) => new Request(`${ORIGIN}${path}`, { headers });

export const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    new Request(`${ORIGIN}${path}`, {
        method: "POST",
        headers: { origin: ORIGIN, cookie: COOKIE, "content-type": "application/json", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
    });

export const json = (body: unknown, status = 200, headers?: HeadersInit) => Response.json(body, { status, headers });
/** A result as Neon's HTTP endpoint returns it: every value is text. */
export const dbResult = (row: Record<string, string> = {}) =>
    json({
        command: "SELECT",
        rowCount: 1,
        fields: Object.keys(row).map((name) => ({ name, dataTypeID: 25 })),
        rows: [Object.values(row)],
    });
export const ok204 = () => new Response(null, { status: 204 });

export function setCookies(...values: string[]) {
    const headers = new Headers({ "content-type": "application/json" });
    for (const value of values) headers.append("set-cookie", value);
    return headers;
}

export const requestUrl = (input: RequestInfo | URL): string =>
    typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

/** Stubs global fetch; each call is answered by the first handler whose key is a prefix of the URL. */
export function routeFetch(routes: Record<string, () => Response | Promise<Response>>) {
    const mock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = requestUrl(input);
        const match = Object.entries(routes).find(([prefix]) => url.startsWith(prefix));
        if (!match) throw new Error(`unexpected fetch ${url}`);
        const [, handle] = match;
        return handle();
    });
    vi.stubGlobal("fetch", mock);
    return mock;
}

export const urls = (mock: ReturnType<typeof routeFetch>) => mock.mock.calls.map(([u]) => requestUrl(u));
export const sent = (mock: ReturnType<typeof routeFetch>, n = 0) => {
    const [url, init] = mock.mock.calls[n] as unknown as [URL, RequestInit];
    return { url: String(url), init, headers: new Headers(init.headers) };
};
