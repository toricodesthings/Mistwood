import { afterEach, describe, expect, it, vi } from "vitest";
import { APPS } from "../../../src/apps";
import { TOO_MANY } from "../../../src/auth";
import { openPage } from "../../support/page";
import { json } from "../../support/worker";

const SEND = "auth/email-otp/send-verification-otp";
const SESSION = "auth/get-session";
const DELETE = "account/delete";
const REVOKE = "account/revoke";
const DROP = "auth/oauth2/delete-consent";
const cadence = APPS.find((app) => app.id === "cadence")!;
const signedIn = {
    [SESSION]: json({ user: { id: "u", name: "Ada", email: "a@b.c" }, session: { id: "here" } }),
    "auth/list-accounts": json([]),
    "auth/list-sessions": json([
        { id: "here", token: "t-here", updatedAt: "2026-12-31" },
        { id: "other", token: "t-other", updatedAt: "2026-12-31" },
    ]),
    "auth/oauth2/get-consents": json(cadence.clientIds.slice(0, 2).map((clientId, i) => ({ id: `c${i}`, clientId }))),
};
const open = (path: string, answers: Parameters<typeof openPage>[1] = {}) =>
    openPage(path, { ...signedIn, ...answers });

afterEach(() => vi.unstubAllGlobals());

describe("opening the account", () => {
    it("sends a signed-out person to sign in", async () => {
        const page = await open("/devices", { [SESSION]: json(null) });
        await vi.waitFor(() => expect(page.location.replace).toHaveBeenCalledWith("/sign-in"));
    });

    it.each([
        ["/apps?arrive&theme=x", "/apps?theme=x"],
        ["/apps?arrive", "/apps"],
    ])("takes the walk's mark out of %s and keeps the rest", async (address, left) => {
        const page = await open(address);
        await expect.poll(page.text).toContain("Connected apps");
        expect(page.history.replaceState).toHaveBeenCalledWith(null, "", left);
    });

    it("says so when part of the account couldn't load, rather than showing it as empty", async () => {
        const page = await open("/apps", { "auth/oauth2/get-consents": json({}, 500) });
        await expect.poll(page.text).toContain("Some account details couldn't load. Reload to try again.");
    });
});

describe("deleting the account", () => {
    const confirm = async (answer: Parameters<typeof openPage>[1][string], phrase = "delete my account") => {
        const page = await open("/delete", { [SEND]: json({}), [DELETE]: answer });
        await expect.poll(page.text).toContain("Send me a code");
        page.press("Send me a code");
        await expect.poll(page.text).toContain("Enter the code we sent to a@b.c");
        page.type("delete-code", "123456");
        page.type("delete-phrase", phrase);
        await vi.waitFor(() =>
            expect(page.element((el) => el.value === phrase && el.localName === "input", "phrase")).toBeTruthy(),
        );
        page.submit();
        return page;
    };

    it("asks for a code and the phrase, then says the account is gone", async () => {
        const page = await confirm(() => new Response(null, { status: 204 }));
        await expect.poll(page.text).toContain("Your Mistwood account is deleted");
        expect(page.sent(DELETE)).toEqual([{ otp: "123456" }]);
    });

    it("never deletes on the wrong phrase, even if the form is submitted", async () => {
        const page = await confirm(json({}), "delete it");
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(page.sent(DELETE)).toEqual([]);
        expect(page.button("Delete account").disabled).toBe(true);
    });

    it.each([
        ["names the app that failed", json({ failed: ["Cadence"] }, 502), "Cadence didn't finish erasing."],
        ["admits its own failure", json({ failed: [] }, 502), "Mistwood couldn't finish deleting your account."],
        ["covers an unreadable failure", () => new Response("<html>", { status: 502 }), "Mistwood couldn't finish"],
        ["covers being offline", () => Promise.reject(new TypeError("offline")), "Deleting isn't available right now."],
    ])("%s, and offers another try with the same code", async (_, answer, message) => {
        const page = await confirm(answer);
        await expect.poll(page.text).toContain(message);
        page.press("Try again");
        await vi.waitFor(() => expect(page.sent(DELETE)).toEqual([{ otp: "123456" }, { otp: "123456" }]));
    });

    it.each([
        [403, "That code isn't right or has expired."],
        [429, TOO_MANY],
    ])("keeps the form open after a %i", async (status, message) => {
        const page = await confirm(json({}, status));
        await expect.poll(page.text).toContain(message);
        expect(page.button("Delete account").disabled).toBe(false);
    });

    it("sends a person whose session ended to sign in", async () => {
        const page = await confirm(json({}, 401));
        await vi.waitFor(() => expect(page.location.replace).toHaveBeenCalledWith("/sign-in"));
    });

    it("says so when the code can't be sent", async () => {
        const page = await open("/delete", { [SEND]: json({}, 429) });
        await expect.poll(page.text).toContain("Send me a code");
        page.press("Send me a code");
        await expect.poll(page.text).toContain(TOO_MANY);
    });
});

describe("disconnecting an app", () => {
    it("tells the app first, then drops every one of its consents", async () => {
        const page = await open("/apps", { [REVOKE]: json({}), [DROP]: json({}) });
        await expect.poll(page.text).toContain("Disconnect");
        page.press("Disconnect");
        await vi.waitFor(() => expect(page.sent(DROP)).toHaveLength(2));
        expect(page.sent(REVOKE)).toEqual([{ reason: "disconnected", appId: "cadence" }]);
        expect(page.sent(DROP)).toEqual([{ id: "c0" }, { id: "c1" }]);
    });

    it("keeps the app connected when it couldn't be told, so it can be tried again", async () => {
        const page = await open("/apps", { [REVOKE]: json({}, 502) });
        await expect.poll(page.text).toContain("Disconnect");
        page.press("Disconnect");
        await expect.poll(page.text).toContain("Couldn't disconnect that app. Try again.");
        expect(page.sent(DROP)).toEqual([]);
    });
});

describe("signing out devices", () => {
    const signOutRow = async (row: number, answers: Parameters<typeof openPage>[1]) => {
        const page = await open("/devices", { [REVOKE]: json({}), "auth/revoke-session": json({}), ...answers });
        await expect.poll(page.text).toContain("This device");
        page.root
            .all()
            .filter((el) => el.localName === "button" && el.text === "Sign out" && el.closest(".item"))
            [row].fire("click");
        return page;
    };

    it("ends the chosen device and stays here", async () => {
        const page = await signOutRow(1, {});
        await vi.waitFor(() => expect(page.sent("auth/revoke-session")).toEqual([{ token: "t-other" }]));
        expect(page.location.replace).not.toHaveBeenCalled();
    });

    it("leaves for sign-in when it is this one", async () => {
        const page = await signOutRow(0, { "auth/sign-out": json({}) });
        await vi.waitFor(() => expect(page.location.replace).toHaveBeenCalledWith("/sign-in"));
        expect(page.sent("auth/revoke-session")).toEqual([]);
    });

    it("says so when the device couldn't be signed out", async () => {
        const page = await signOutRow(1, { "auth/revoke-session": json({}, 500) });
        await expect.poll(page.text).toContain("Couldn't sign out that device. Try again.");
    });
});

describe("ways to sign in", () => {
    const LINK = "auth/link-social";
    const UNLINK = "auth/unlink-account";
    const linked = json([{ providerId: "google" }]);

    it("sends the person to the provider to connect it, and back here", async () => {
        const page = await open("/ways", { [LINK]: json({ url: "https://google.test/ok", redirect: true }) });
        await expect.poll(page.text).toContain("GoogleNot connected");
        page.press("Connect");
        await vi.waitFor(() => expect(page.location.assign).toHaveBeenCalledWith("https://google.test/ok"));
        expect(page.sent(LINK)).toEqual([{ provider: "google", callbackURL: page.location.href }]);
    });

    it("removes a connected provider and shows it gone", async () => {
        let accounts = linked;
        const page = await open("/ways", {
            "auth/list-accounts": () => accounts.clone(),
            [UNLINK]: () => {
                accounts = json([]);
                return json({});
            },
        });
        await expect.poll(page.text).toContain("GoogleConnected");
        page.press("Remove");
        await expect.poll(page.text).toContain("GoogleNot connected");
        expect(page.sent(UNLINK)).toEqual([{ providerId: "google" }]);
    });

    it.each([
        ["Remove", linked, UNLINK, "Couldn't remove Google. Try again."],
        ["Connect", json([]), LINK, "Couldn't connect Google. Try again."],
    ])("says so when %s fails", async (name, accounts, path, message) => {
        const page = await open("/ways", { "auth/list-accounts": accounts, [path]: json({}, 500) });
        await expect.poll(page.text).toContain(name);
        page.press(name);
        await expect.poll(page.text).toContain(message);
    });
});

describe("the profile", () => {
    const PICTURE = "account/picture";
    const UPDATE = "auth/update-user";
    const webp = new Blob(["x"], { type: "image/webp" });
    // Vitest leaves Radix on React itself, which can't draw inside Preact, so the picture dialog is stood in for.
    const openProfile = async (answers: Parameters<typeof openPage>[1]) => {
        vi.doMock("../../../src/ui/AvatarEditor", async () => {
            const { h } = await import("preact");
            return {
                AvatarEditor: (props: { onApply: (picture: Blob) => void }) =>
                    h("button", { onClick: () => props.onApply(webp) }, "Apply picture"),
            };
        });
        const page = await open("/", answers);
        await expect.poll(page.text).toContain("Apply picture");
        return page;
    };
    afterEach(() => vi.doUnmock("../../../src/ui/AvatarEditor"));

    it("uploads a new picture, then points the account at it", async () => {
        const image = "https://account.test/api/picture/u?v=2";
        const page = await openProfile({ [PICTURE]: json({ url: image }), [UPDATE]: json({}) });
        page.press("Apply picture");
        await vi.waitFor(() => expect(page.sent(UPDATE)).toEqual([{ image }]));
        expect(page.sent(PICTURE)).toEqual([webp]);
    });

    it.each([
        ["the upload", { [PICTURE]: json({}, 502) }],
        ["the account update", { [PICTURE]: json({ url: "x" }), [UPDATE]: json({}, 500) }],
    ])("says the picture wasn't saved when %s fails", async (_, answers) => {
        const page = await openProfile(answers);
        page.press("Apply picture");
        await expect.poll(page.text).toContain("Couldn't save your picture. Try again.");
    });
});
