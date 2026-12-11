import { createAuthClient } from "@neon/auth";

type Result<T> = Promise<{ data: T | null; error: { status: number } | null }>;

export interface SessionUser {
    id: string;
    name: string;
    email: string;
    image?: string | null;
}
export interface DeviceSession {
    id: string;
    token: string;
    userAgent?: string | null;
    updatedAt: string | Date;
}
export interface Consent {
    id: string;
    clientId: string;
}

// @neon/auth 0.8's types omit the emailOtp and oauth2 plugins that its runtime client has, so the surface used here is declared.
interface Auth {
    getSession(): Result<{ session: { id: string }; user: SessionUser }>;
    signIn: {
        social(a: { provider: string; callbackURL: string }): Result<unknown>;
        emailOtp(a: { email: string; otp: string }): Result<{ redirect?: boolean }>;
    };
    emailOtp: { sendVerificationOtp(a: { email: string; type: "sign-in" }): Result<unknown> };
    oauth2: {
        continue(a: { selected: boolean }): Result<unknown>;
        consent(a: { accept: boolean }): Result<unknown>;
        getConsents(): Result<Consent[]>;
        deleteConsent(a: { id: string }): Result<unknown>;
    };
    listSessions(): Result<DeviceSession[]>;
    revokeSession(a: { token: string }): Result<unknown>;
    signOut(): Result<unknown>;
    listAccounts(): Result<{ providerId: string }[]>;
    linkSocial(a: { provider: string; callbackURL: string }): Result<unknown>;
    unlinkAccount(a: { providerId: string }): Result<unknown>;
    updateUser(a: { name?: string; image?: string }): Result<unknown>;
}

// @neon/auth's customFetchImpl throws AuthApiError on non-2xx responses instead of resolving { data, error }.
function settle<T extends object>(target: T): T {
    return new Proxy(target, {
        get(obj, prop, receiver) {
            const value = Reflect.get(obj, prop, receiver);
            return value !== null && (typeof value === "object" || typeof value === "function") ? settle(value) : value;
        },
        apply(fn, thisArg, args) {
            const out = Reflect.apply(fn as (...a: unknown[]) => unknown, thisArg, args);
            return out !== null && typeof out === "object" && "then" in out && typeof out.then === "function"
                ? (out as Promise<unknown>).catch((err: { status?: number; error?: { status?: number } }) => ({
                      data: null,
                      error: { status: err?.error?.status ?? err?.status ?? 0 },
                  }))
                : out;
        },
    });
}

export const auth = settle(createAuthClient(`${location.origin}/api/auth`)) as unknown as Auth;

export const TOO_MANY = "Too many tries. Wait a minute and try again.";

export const rateLimitMessage = (status: number | undefined, fallback: string): string =>
    status === 429 ? TOO_MANY : fallback;

export function notifyRevoke(reason: "disconnected" | "signed_out", appId?: string) {
    return fetch("/api/account/revoke", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason, ...(appId ? { appId } : {}) }),
    }).then(
        (response) => response.ok,
        () => false,
    );
}

export async function signOutEverywhere(redirectTo: string): Promise<string | undefined> {
    await notifyRevoke("signed_out");
    const { error } = await auth.signOut();
    if (error) return rateLimitMessage(error.status, "Couldn't sign out. Try again.");
    location.replace(redirectTo);
    return undefined;
}
