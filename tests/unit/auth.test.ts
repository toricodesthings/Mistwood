import { afterEach, describe, expect, it, vi } from "vitest";
import { json } from "../support/worker";

const at = (path: string) => {
    const { origin, href, search } = new URL(path, "http://localhost:5173");
    const loc = {
        origin,
        href,
        search,
        assign(next: string) {
            loc.href = next;
        },
    };
    return loc;
};
const LOC = at("/");
vi.stubGlobal("location", LOC);

const { auth, notifyRevoke, signOut, signOutDevice, TOO_MANY } = await import("../../src/auth");
const { tooManyTries } = await import("../../worker/auth-proxy");
const stubFetch = (impl: () => Promise<Response>) => {
    const mock = vi.fn(impl);
    vi.stubGlobal("fetch", mock);
    return mock;
};

const sentCall = (mock: ReturnType<typeof stubFetch>, i = 0) => {
    const [url, init] = mock.mock.calls[i] as unknown as [string, RequestInit | undefined];
    return { url, method: init?.method ?? "GET", body: init?.body && JSON.parse(init.body as string) };
};

describe("auth client", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.stubGlobal("location", LOC);
    });

    it("resolves { data: null, error: { status } } on refusals and network failures", async () => {
        stubFetch(async () => json({ message: "Unauthorized" }, 401));
        expect(await auth.listAccounts()).toEqual({ data: null, error: { status: 401 } });

        stubFetch(async () => json({ message: "Too many requests" }, 429));
        expect(await auth.emailOtp.sendVerificationOtp({ email: "a@b.c", type: "sign-in" })).toEqual({
            data: null,
            error: { status: 429 },
        });
        expect(await auth.oauth2.getConsents()).toEqual({ data: null, error: { status: 429 } });

        stubFetch(() => Promise.reject(new TypeError("offline")));
        expect(await auth.getSession()).toEqual({ data: null, error: { status: 0 } });
    });

    it("passes successful responses through unchanged and talks to the same-origin proxy", async () => {
        const mock = stubFetch(async () => json([{ providerId: "google" }]));
        expect(await auth.listAccounts()).toEqual({ data: [{ providerId: "google" }], error: null });
        expect(sentCall(mock)).toEqual({ url: `${LOC.origin}/api/auth/list-accounts`, method: "GET", body: undefined });
    });

    it("reads an empty answer as no data", async () => {
        stubFetch(async () => new Response(""));
        expect(await auth.signOut()).toEqual({ data: null, error: null });
    });

    it("sends only the signed part of an app's request with every change, and nothing without a full signature", async () => {
        const signed = "client_id=c&state=a+b&ba_param=client_id&ba_param=state&ba_param=ba_param&sig=x%2By%3D";
        const mock = stubFetch(async () => json({}));
        vi.stubGlobal("location", at(`/allow?utm=1&${signed}`));
        await auth.oauth2.consent({ accept: true });
        expect(sentCall(mock)).toEqual({
            url: `${LOC.origin}/api/auth/oauth2/consent`,
            method: "POST",
            body: { accept: true, oauth_query: signed },
        });
        vi.stubGlobal("location", at("/allow?client_id=c&sig=x"));
        await auth.oauth2.consent({ accept: false });
        expect(sentCall(mock, 1).body).toEqual({ accept: false });
    });

    it.each([
        ["https://app.test/cb?code=1", true, "https://app.test/cb?code=1"],
        ["myapp://cb?code=1", true, "myapp://cb?code=1"],
        ["https://app.test/", false, `${LOC.origin}/sign-in`],
        ["java\nscript:alert(1)", true, `${LOC.origin}/sign-in`],
        ["data:text/html,x", true, `${LOC.origin}/sign-in`],
    ])("follows %s (redirect: %s) to %s", async (url, redirect, href) => {
        const page = at("/sign-in");
        vi.stubGlobal("location", page);
        stubFetch(async () => json({ url, redirect }));
        await auth.oauth2.continue({ selected: true });
        expect(page.href).toBe(href);
    });

    it("trades a provider's one-time code for the session and clears it from the address", async () => {
        const replaceState = vi.fn();
        vi.stubGlobal("history", { state: null, replaceState });
        vi.stubGlobal("location", at("/sign-in?neon_auth_session_verifier=t%2B1&theme=x"));
        const mock = stubFetch(async () => json({ session: { id: "s" }, user: { id: "u" } }));
        expect((await auth.getSession()).data?.user.id).toBe("u");
        expect(sentCall(mock).url).toBe(`${LOC.origin}/api/auth/get-session?neon_auth_session_verifier=t%2B1`);
        expect(replaceState).toHaveBeenCalledWith(null, "", `${LOC.origin}/sign-in?theme=x`);
    });

    it("drops a refused code and still finds the session this browser already has", async () => {
        const replaceState = vi.fn();
        vi.stubGlobal("history", { state: null, replaceState });
        vi.stubGlobal("location", at("/sign-in?neon_auth_session_verifier=stale"));
        const mock = stubFetch(async () => json({ session: { id: "s" }, user: { id: "u" } }));
        mock.mockResolvedValueOnce(json({ code: "SESSION_CHALLENGE_COOKIE_NOT_FOUND" }, 400));
        expect((await auth.getSession()).data?.user.id).toBe("u");
        expect(sentCall(mock, 1).url).toBe(`${LOC.origin}/api/auth/get-session`);
        expect(replaceState).toHaveBeenCalledWith(null, "", `${LOC.origin}/sign-in`);
    });

    it("keeps the code while offline, so a reload can try it again", async () => {
        const replaceState = vi.fn();
        vi.stubGlobal("history", { state: null, replaceState });
        vi.stubGlobal("location", at("/sign-in?neon_auth_session_verifier=t"));
        stubFetch(() => Promise.reject(new TypeError("offline")));
        expect((await auth.getSession()).error).toEqual({ status: 0 });
        expect(replaceState).not.toHaveBeenCalled();
    });
});

describe("notifyRevoke", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("posts the reason (and optional appId) as JSON to /api/account/revoke", async () => {
        const mock = stubFetch(async () => new Response(null, { status: 200 }));
        expect(await notifyRevoke("signed_out")).toBe(true);
        const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe("/api/account/revoke");
        expect(init.method).toBe("POST");
        expect(init.headers).toEqual({ "content-type": "application/json" });
        expect(JSON.parse(init.body as string)).toEqual({ reason: "signed_out" });

        await notifyRevoke("disconnected", { appId: "cadence" });
        expect(JSON.parse((mock.mock.calls[1] as unknown as [string, RequestInit])[1].body as string)).toEqual({
            reason: "disconnected",
            appId: "cadence",
        });
    });

    it("answers false when the server refuses or offline", async () => {
        stubFetch(async () => new Response(null, { status: 502 }));
        expect(await notifyRevoke("signed_out")).toBe(false);
        stubFetch(() => Promise.reject(new TypeError("offline")));
        expect(await notifyRevoke("signed_out")).toBe(false);
    });
});

describe("signing out", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.stubGlobal("location", LOC);
    });
    const device = { id: "s-2", token: "t-2", updatedAt: "" };
    const paths = (mock: ReturnType<typeof stubFetch>) => mock.mock.calls.map((_, i) => sentCall(mock, i).url);

    it("ends the device's app tokens before its session", async () => {
        vi.stubGlobal("location", at("/devices"));
        const mock = stubFetch(async () => json({}));
        expect(await signOutDevice(device)).toEqual({ data: {}, error: null });
        expect(paths(mock)).toEqual(["/api/account/revoke", `${LOC.origin}/api/auth/revoke-session`]);
        expect(sentCall(mock).body).toEqual({ reason: "signed_out", sessionId: "s-2" });
        expect(sentCall(mock, 1).body).toEqual({ token: "t-2" });
    });

    it("still signs out a browser whose session is already gone", async () => {
        vi.stubGlobal("location", { ...at("/devices"), replace: vi.fn() });
        const mock = stubFetch(async () => json({}));
        mock.mockResolvedValueOnce(new Response(null, { status: 401 }));
        expect(await signOut()).toBeUndefined();
        expect(paths(mock)).toEqual(["/api/account/revoke", `${LOC.origin}/api/auth/sign-out`]);
    });

    it.each([
        [true, "/sign-in?client_id=c&sig=x"],
        [false, "/sign-in"],
    ])("leaves for sign-in, keeping the app's request only when asked (%s)", async (keepSearch, destination) => {
        const replace = vi.fn();
        vi.stubGlobal("location", { ...at("/allow?client_id=c&sig=x"), replace });
        stubFetch(async () => json({}));
        await signOut(keepSearch);
        expect(replace).toHaveBeenCalledExactlyOnceWith(destination);
    });

    it.each([
        [429, TOO_MANY],
        [500, "Couldn't sign out. Try again."],
    ])("stays on the page and says why when signing out answers %i", async (status, message) => {
        const replace = vi.fn();
        vi.stubGlobal("location", { ...at("/devices"), replace });
        const mock = stubFetch(async () => json({}, status));
        mock.mockResolvedValueOnce(json({}));
        expect(await signOut()).toBe(message);
        expect(replace).not.toHaveBeenCalled();
    });

    it.each([
        ["another device", () => signOutDevice(device)],
        ["this device", () => signOut()],
    ])("keeps the session of %s when its app tokens couldn't be ended", async (_, run) => {
        const mock = stubFetch(async () => new Response(null, { status: 502 }));
        expect(await run()).toBeTruthy();
        expect(paths(mock)).toEqual(["/api/account/revoke"]);
    });
});

describe("TOO_MANY", () => {
    it("is the same sentence the Worker sends on 429", async () => {
        expect(((await tooManyTries().json()) as { message: string }).message).toBe(TOO_MANY);
    });
});
