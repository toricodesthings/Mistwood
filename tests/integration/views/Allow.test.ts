import { afterEach, describe, expect, it, vi } from "vitest";
import { APPS } from "../../../src/apps";
import { openPage } from "../../support/page";
import { json } from "../../support/worker";

const CONSENT = "auth/oauth2/consent";
const SESSION = "auth/get-session";
const REVOKE = "account/revoke";
const wisp = APPS.find((app) => app.id === "wisp")!;
const signed = `client_id=${wisp.clientIds[0]}&scope=openid+email&ba_param=client_id&ba_param=scope&ba_param=ba_param&sig=x`;
const session = json({ user: { id: "u", name: "Ada", email: "a@b.c" }, session: { id: "s" } });
const open = (answers: Parameters<typeof openPage>[1] = {}, query = signed) =>
    openPage(`/allow?${query}`, { [SESSION]: session, ...answers });

afterEach(() => vi.unstubAllGlobals());

describe("/allow", () => {
    it("names the app, exactly what it asked for, and who is signed in", async () => {
        const page = await open();
        await expect.poll(page.text).toContain("Signed in as a@b.c");
        expect(page.text()).toContain("Continue to Wisp");
        const asked = page.element((el) => el.localName === "ul", "list").children;
        expect(asked.map((line) => line.text)).toEqual(["Know it's you", "See your email address"]);
    });

    it("claims nothing for an app that didn't say what it wants", async () => {
        const page = await open({}, signed.replace("&scope=openid+email", ""));
        await expect.poll(page.text).toContain("Continue to Wisp");
        expect(page.element((el) => el.localName === "ul", "list").children).toEqual([]);
    });

    it.each([
        ["Allow", true],
        ["Not now", false],
    ])("sends the answer of %s with the app's signed request, then goes where it leads", async (name, accept) => {
        const page = await open({ [CONSENT]: json({ url: "wisp://cb", redirect: true }) });
        page.press(name);
        await vi.waitFor(() => expect(page.location.assign).toHaveBeenCalledWith("wisp://cb"));
        expect(page.sent(CONSENT)).toEqual([{ accept, oauth_query: signed }]);
    });

    it("says so when the answer isn't taken, and lets the person answer again", async () => {
        const page = await open({ [CONSENT]: json({}, 400) });
        page.press("Allow");
        await expect.poll(page.text).toContain("That didn't go through. Go back to the app and try again.");
        expect(page.button("Allow").disabled).toBe(false);
    });

    it("offers nothing to allow for an app Mistwood doesn't know", async () => {
        const page = await open({}, "client_id=stranger&sig=x");
        await expect.poll(page.text).toContain("This app isn't part of Mistwood");
        expect(() => page.button("Allow")).toThrow('no "Allow" button');
    });

    it("sends a signed-out person to sign in with the app's request intact", async () => {
        const page = await open({ [SESSION]: json(null) });
        await vi.waitFor(() => expect(page.location.replace).toHaveBeenCalledWith(`/sign-in?${signed}`));
    });

    it("lets someone else sign in for the same app", async () => {
        const page = await open({ [REVOKE]: json({}), "auth/sign-out": json({}) });
        await expect.poll(page.text).toContain("Signed in as a@b.c");
        page.press("Sign out");
        await vi.waitFor(() => expect(page.location.replace).toHaveBeenCalledWith(`/sign-in?${signed}`));
    });
});
