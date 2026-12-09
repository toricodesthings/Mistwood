import { vi } from "vitest";
import type { Env } from "../../worker/env";

export const ORIGIN = "https://account.test";
export const NEON = "https://auth.test/accounts/auth";
export const COOKIE = "__Secure-neon-auth.session_token=abc";

export const makeEnv = (overrides: Record<string, unknown> = {}): Env =>
    ({
        ASSETS: { fetch: vi.fn(), connect: vi.fn() },
        NEON_AUTH_BASE_URL: NEON,
        NEON_API_KEY: "neon-key",
        NEON_PROJECT_ID: "proj",
        NEON_BRANCH_ID: "br",
        ERASE_SECRET_ALPHA: "alpha-secret",
        ERASE_SECRET_BETA: "beta-secret",
        ...overrides,
    }) as unknown as Env;

export const limiter = (success: boolean) => ({ limit: vi.fn(async (_opts: { key: string }) => ({ success })) });

export const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    new Request(`${ORIGIN}${path}`, {
        method: "POST",
        headers: { origin: ORIGIN, cookie: COOKIE, "content-type": "application/json", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
    });

export const json = (body: unknown, status = 200) => Response.json(body, { status });

export function setCookies(...values: string[]) {
    const headers = new Headers({ "content-type": "application/json" });
    for (const value of values) headers.append("set-cookie", value);
    return headers;
}

/** Stubs global fetch; each call is answered by the first handler whose key is a prefix of the URL. */
export function routeFetch(routes: Record<string, () => Response | Promise<Response>>) {
    const mock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = String(input);
        const key = Object.keys(routes).find((prefix) => url.startsWith(prefix));
        if (!key) throw new Error(`unexpected fetch ${url}`);
        return routes[key]();
    });
    vi.stubGlobal("fetch", mock);
    return mock;
}
