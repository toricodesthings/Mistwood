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

const VERIFIER = "neon_auth_session_verifier";

// The part of the app's signed request that `sig` covers. Better Auth reads it from the body of every call that changes
// something, and refuses a request with parameters its signature doesn't name.
function signedQuery(search: string): string | undefined {
    const params = new URLSearchParams(search);
    const names = new Set(params.getAll("ba_param"));
    if (!params.has("sig") || names.size === 0) return undefined;
    return new URLSearchParams(
        [...params].filter(([key]) => key === "sig" || key === "ba_param" || names.has(key)),
    ).toString();
}

const BLOCKED_SCHEMES = new Set(["javascript", "data", "vbscript"]);

// Better Auth answers some calls with the next page to open.
function follow(data: unknown) {
    const { url, redirect } = (data ?? {}) as { url?: unknown; redirect?: unknown };
    if (!redirect || typeof url !== "string") return;
    const scheme = new URL(url, location.href).protocol.slice(0, -1).toLowerCase();
    if (!BLOCKED_SCHEMES.has(scheme)) location.assign(url);
}

async function call<T>(path: string, init?: RequestInit): Result<T> {
    try {
        const url = new URL(`/api/auth/${path}`, location.origin);
        if ([location.origin].includes(url.origin)) {
            const response = await fetch(url.href, init);
            if (!response.ok) return { data: null, error: { status: response.status } };
            const data = (await response.json().catch(() => null)) as T | null;
            follow(data);
            return { data, error: null };
        }
    } catch {
        return { data: null, error: { status: 0 } };
    }
    return { data: null, error: { status: 0 } };
}

const post =
    <A extends object, T = unknown>(path: string) =>
    (body?: A) =>
        call<T>(path, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...body, oauth_query: signedQuery(location.search) }),
        });

// Back from a provider, the page's address carries a one-time code that turns into the session.
async function getSession() {
    type Session = { session: { id: string }; user: SessionUser };
    const page = new URL(location.href);
    const verifier = page.searchParams.get(VERIFIER);
    if (!verifier) return call<Session>("get-session");
    const result = await call<Session>(`get-session?${new URLSearchParams({ [VERIFIER]: verifier })}`);
    // Offline: the code may still be good, so a reload can try it again.
    if (result.error?.status === 0) return result;
    // Left in the address, a refused code hides a signed-in session and rides into the next provider's callbackURL.
    page.searchParams.delete(VERIFIER);
    history.replaceState(history.state, "", page.href);
    return result.data?.session ? result : call<Session>("get-session");
}

// Written by hand rather than with @neon/auth's client, which is over half the sign-in page's script.
export const auth = {
    getSession,
    signIn: {
        social: post<{ provider: string; callbackURL: string }>("sign-in/social"),
        emailOtp: post<{ email: string; otp: string }, { redirect?: boolean }>("sign-in/email-otp"),
    },
    emailOtp: { sendVerificationOtp: post<{ email: string; type: "sign-in" }>("email-otp/send-verification-otp") },
    oauth2: {
        continue: post<{ selected: boolean }>("oauth2/continue"),
        consent: post<{ accept: boolean }>("oauth2/consent"),
        getConsents: () => call<Consent[]>("oauth2/get-consents"),
        deleteConsent: post<{ id: string }>("oauth2/delete-consent"),
    },
    listSessions: () => call<DeviceSession[]>("list-sessions"),
    revokeSession: post<{ token: string }>("revoke-session"),
    signOut: post<Record<string, never>>("sign-out"),
    listAccounts: () => call<{ providerId: string }[]>("list-accounts"),
    linkSocial: post<{ provider: string; callbackURL: string }>("link-social"),
    unlinkAccount: post<{ providerId: string }>("unlink-account"),
    updateUser: post<{ name?: string; image?: string }>("update-user"),
};

export const TOO_MANY = "Too many tries. Wait a minute and try again.";

export const rateLimitMessage = (status: number | undefined, fallback: string): string =>
    status === 429 ? TOO_MANY : fallback;

export function notifyRevoke(
    reason: "disconnected" | "signed_out",
    target: { appId?: string; sessionId?: string } = {},
) {
    return fetch("/api/account/revoke", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason, ...target }),
    }).then(
        // 401: no session is left, so this browser has nothing to end and can still sign out.
        (response) => response.ok || response.status === 401,
        () => false,
    );
}

// App tokens go first: ending the session unties them from it, and they could no longer be found.
export async function signOutDevice({ id, token }: DeviceSession) {
    if (!(await notifyRevoke("signed_out", { sessionId: id }))) return { error: { status: 0 } };
    return auth.revokeSession({ token });
}

export async function signOut(keepSearch = false): Promise<string | undefined> {
    const failed = "Couldn't sign out. Try again.";
    if (!(await notifyRevoke("signed_out"))) return failed;
    const { error } = await auth.signOut();
    if (error) return rateLimitMessage(error.status, failed);
    location.replace(`/sign-in${keepSearch ? location.search : ""}`);
    return undefined;
}
