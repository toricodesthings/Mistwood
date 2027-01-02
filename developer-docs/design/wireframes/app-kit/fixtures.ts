// Stands in for src/auth.ts. ?fail=social | code | erase picks a failure state.
const fail = new URLSearchParams(location.search).get("fail");
const ok = <T>(data: T) => Promise.resolve({ data, error: null });
const no = (status: number) => Promise.resolve({ data: null, error: { status } });

export const TOO_MANY = "Too many tries. Wait a minute and try again.";
export const rateLimitMessage = (status: number | undefined, fallback: string) => (status === 429 ? TOO_MANY : fallback);
export const notifyRevoke = () => Promise.resolve(undefined);
export const signOutEverywhere = (): Promise<string | undefined> => Promise.resolve(undefined);

const user = { id: "u1", name: "Ada Lovelace", email: "ada@lovelace.dev", image: null };
const cadence = new URLSearchParams(location.search).get("client_id") ?? "";

export const auth = {
    getSession: () => ok({ session: { id: "s1" }, user }),
    signIn: {
        social: () => (fail === "social" ? no(502) : ok({})),
        emailOtp: () => (fail === "code" ? no(401) : ok({})),
    },
    emailOtp: { sendVerificationOtp: () => ok({}) },
    oauth2: {
        continue: () => ok({}),
        consent: () => ok({}),
        getConsents: () => ok([{ id: "c1", clientId: cadence }]),
        deleteConsent: () => ok({}),
    },
    listSessions: () =>
        ok([
            { id: "s1", token: "t1", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:130.0) Gecko/20100101 Firefox/130.0", updatedAt: new Date() },
            { id: "s2", token: "t2", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1", updatedAt: new Date(Date.now() - 2 * 86_400_000) },
        ]),
    revokeSession: () => ok({}),
    signOut: () => ok({}),
    listAccounts: () => ok([{ providerId: "google" }]),
    linkSocial: () => ok({}),
    unlinkAccount: () => ok({}),
    updateUser: () => ok({}),
};

const realFetch = window.fetch.bind(window);
window.fetch = (input, init) =>
    String(input).startsWith("/api/account/delete")
        ? Promise.resolve(
              fail === "erase"
                  ? new Response(JSON.stringify({ failed: ["Cadence"] }), { status: 502 })
                  : new Response(null, { status: 204 }),
          )
        : realFetch(input, init);
