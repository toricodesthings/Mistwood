import { afterEach, describe, expect, it, vi } from "vitest";
import { TOO_MANY } from "../../../src/auth";
import { APPS } from "../../../src/apps";
import { openPage } from "../../support/page";
import { json } from "../../support/worker";

const SEND = "auth/email-otp/send-verification-otp";
const VERIFY = "auth/sign-in/email-otp";
const CONTINUE = "auth/oauth2/continue";
const SESSION = "auth/get-session";
const SOCIAL = "auth/sign-in/social";
const cadence = APPS.find((app) => app.id === "cadence")!;
const signed = `client_id=${cadence.clientIds[0]}&ba_param=client_id&ba_param=ba_param&sig=x`;
const BACK = "https://app.test/cb?code=1";
const toApp = () => json({ url: BACK, redirect: true });
const session = () => json({ user: { id: "u", name: "Ada", email: "a@b.c" }, session: { id: "s" } });

const askForCode = async (address: string, answers: Parameters<typeof openPage>[1]) => {
    const page = await openPage(address, { [SEND]: json({}), ...answers });
    page.type("email", "a@b.c");
    await vi.waitFor(() => expect(page.element((el) => el.value === "a@b.c", "email")).toBeTruthy());
    page.submit();
    return page;
};
const enterCode = async (address: string, answers: Parameters<typeof openPage>[1]) => {
    const page = await askForCode(address, answers);
    await expect.poll(page.text).toContain("Enter the code we sent to a@b.c");
    expect(page.button("Sign in").disabled).toBe(true);
    page.type("code", "12-34 56");
    await vi.waitFor(() => expect(page.button("Sign in").disabled).toBe(false));
    page.submit();
    return page;
};

afterEach(() => {
    vi.doUnmock("../../../src/views/Account");
    vi.doUnmock("../../../src/ui/AvatarEditor");
    vi.unstubAllGlobals();
});

describe("signing in with a code", () => {
    it("sends the code, checks it, and goes back to the app that asked", async () => {
        const page = await enterCode(`/sign-in?${signed}`, { [VERIFY]: json({}), [CONTINUE]: toApp });
        await vi.waitFor(() => expect(page.location.assign).toHaveBeenCalledWith(BACK));
        expect(page.sent(SEND)).toEqual([{ email: "a@b.c", type: "sign-in", oauth_query: signed }]);
        expect(page.sent(VERIFY)).toEqual([{ email: "a@b.c", otp: "123456", oauth_query: signed }]);
    });

    it("leaves the moving on to the issuer when its answer already redirects", async () => {
        const page = await enterCode(`/sign-in?${signed}`, { [VERIFY]: toApp });
        await vi.waitFor(() => expect(page.location.assign).toHaveBeenCalledExactlyOnceWith(BACK));
        expect(page.sent(CONTINUE)).toEqual([]);
    });

    it("opens the account in place when no app asked", async () => {
        // Vitest leaves Radix on React itself, which can't draw inside Preact.
        vi.doMock("../../../src/ui/AvatarEditor", () => ({ AvatarEditor: () => null }));
        let signedIn = false;
        const page = await enterCode("/sign-in", {
            [VERIFY]: () => {
                signedIn = true;
                return json({});
            },
            [SESSION]: () => (signedIn ? session() : json(null)),
        });
        await expect.poll(page.text).toContain("Profile");
        expect(page.history.replaceState).toHaveBeenCalledWith(null, "", "/");
    });

    it("loads the account page afresh when a deploy has replaced its file", async () => {
        vi.doMock("../../../src/views/Account", () => {
            throw new Error("404");
        });
        const page = await enterCode("/sign-in", { [VERIFY]: json({}) });
        await vi.waitFor(() => expect(page.location.replace).toHaveBeenCalledWith("/"));
    });

    it.each([
        [400, "That code isn't right or has expired"],
        [429, TOO_MANY],
    ])("keeps the person on the code after a %i, ready to try again", async (status, message) => {
        const page = await enterCode("/sign-in", { [VERIFY]: json({}, status) });
        await expect.poll(page.text).toContain(message);
        expect(page.button("Sign in").disabled).toBe(false);
    });

    it("says so when the code was right but the app's request can't be finished", async () => {
        const page = await enterCode(`/sign-in?${signed}`, { [VERIFY]: json({}), [CONTINUE]: json({}, 400) });
        await expect.poll(page.text).toContain("Couldn't finish signing in. Go back to the app and try again.");
    });

    it("says so when the code can't be sent, and stays on the email", async () => {
        const page = await askForCode("/sign-in", { [SEND]: json({}, 500) });
        await expect.poll(page.text).toContain("Couldn't send a code. Check the address and try again.");
        expect(page.text()).not.toContain("Enter the code");
    });

    it("forgets the code and its error when the person changes the email", async () => {
        const page = await enterCode("/sign-in", { [VERIFY]: json({}, 400) });
        await expect.poll(page.text).toContain("That code isn't right");
        page.press("Use a different email");
        await expect.poll(page.text).toContain("Send me a code");
        expect(page.text()).not.toContain("That code isn't right");
        page.submit();
        await expect.poll(page.text).toContain("Enter the code we sent to");
        expect(page.button("Sign in").disabled).toBe(true);
    });
});

describe("signing in with a provider", () => {
    it("starts at the provider and comes back to this same request", async () => {
        const page = await openPage(`/sign-in?${signed}`, { [SOCIAL]: json({ url: BACK, redirect: true }) });
        expect(page.text()).toContain("Sign in to Cadence");
        page.press("Continue with Google");
        await vi.waitFor(() => expect(page.location.assign).toHaveBeenCalledWith(BACK));
        expect(page.sent(SOCIAL)).toEqual([
            { provider: "google", callbackURL: page.location.href, oauth_query: signed },
        ]);
    });

    it("says so when the provider can't be reached, and frees the buttons", async () => {
        const page = await openPage("/sign-in", { [SOCIAL]: json({}, 500) });
        page.press("Continue with GitHub");
        await expect.poll(page.text).toContain("Couldn't reach that provider. Try again, or use a code.");
        expect(page.button("Continue with GitHub").disabled).toBe(false);
    });

    it("slides the highlight under a mouse, never a finger", async () => {
        const page = await openPage("/sign-in", {});
        const github = page.button("Continue with GitHub");
        const group = github.closest(".provider-group")!;
        const hover = (pointerType: string, target = github) => group.fire("pointerover", { pointerType, target });
        hover("touch");
        expect(group.style.setProperty).not.toHaveBeenCalled();
        hover("mouse");
        expect(group.style.setProperty).toHaveBeenCalledWith("--i", "1");
        expect(group.hasAttribute("data-live")).toBe(true);
        group.fire("pointerleave");
        expect(group.hasAttribute("data-live")).toBe(false);
    });
});

describe("arriving at /sign-in", () => {
    it("sends a signed-in person straight on to the app", async () => {
        const page = await openPage(`/sign-in?${signed}`, { [SESSION]: session, [CONTINUE]: toApp });
        await vi.waitFor(() => expect(page.location.assign).toHaveBeenCalledWith(BACK));
    });

    it("goes to the account when the app's request has expired", async () => {
        const page = await openPage(`/sign-in?${signed}`, { [SESSION]: session, [CONTINUE]: json({}, 400) });
        await vi.waitFor(() => expect(page.location.replace).toHaveBeenCalledWith("/"));
    });

    it("never skips the page when the app asked for a fresh sign-in", async () => {
        const page = await openPage(`/sign-in?${signed}&prompt=login`, { [SESSION]: session, [CONTINUE]: toApp });
        await expect.poll(page.text).toContain("Sign in to Cadence");
        expect(page.sent(SESSION)).toEqual([]);
        expect(page.location.assign).not.toHaveBeenCalled();
    });

    it("finishes a provider's sign-in even then, since that was the fresh one", async () => {
        const page = await openPage(`/sign-in?${signed}&prompt=login&neon_auth_session_verifier=v`, {
            [SESSION]: session,
            [CONTINUE]: toApp,
        });
        await vi.waitFor(() => expect(page.location.assign).toHaveBeenCalledWith(BACK));
    });

    it("loads the whole page, without the spent code, when the handover to an app fails", async () => {
        const page = await openPage(`/sign-in?${signed}&neon_auth_session_verifier=v`, { [SESSION]: json(null) });
        await vi.waitFor(() => expect(page.location.replace).toHaveBeenCalledWith(`/sign-in?${signed}`));
    });

    it("shows the form when a provider's code leads to no session", async () => {
        const page = await openPage("/sign-in?neon_auth_session_verifier=v", { [SESSION]: json(null) });
        await expect.poll(page.text).toContain("Sign in to Mistwood");
    });
});
