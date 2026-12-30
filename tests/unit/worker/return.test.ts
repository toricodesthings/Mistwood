import { describe, expect, it, vi } from "vitest";
import { ORIGIN } from "../../support/worker";

vi.mock("../../../src/apps", async () => ({ APPS: (await import("../../fixtures/apps")).APPS }));
const { returnToApp } = await import("../../../worker/return");

const hit = (pathAndQuery: string) => returnToApp(new URL(`${ORIGIN}${pathAndQuery}`));

describe("returnToApp", () => {
    it("redirects to the allowed loopback port with code, state, no-store and no-referrer", () => {
        const res = hit("/api/return/quiet?state=47831.abc123&code=xyz");
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("http://127.0.0.1:47831/callback?code=xyz&state=47831.abc123");
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(res.headers.get("x-content-type-options")).toBe("nosniff");
        expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    });

    it("forwards error and allows dots inside the nonce", () => {
        const res = hit("/api/return/quiet?state=47832.part1.part2&error=access_denied");
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe(
            "http://127.0.0.1:47832/callback?error=access_denied&state=47832.part1.part2",
        );
    });

    it("drops extra parameters", () => {
        const res = hit("/api/return/quiet?state=47831.x&code=y&iss=https://evil.test&extra=1");
        expect(res.status).toBe(302);
        expect(res.headers.get("location")).toBe("http://127.0.0.1:47831/callback?code=y&state=47831.x");
    });

    it.each([
        ["unknown app", "/api/return/nope?state=47831.x&code=y"],
        ["app without loopbackPorts", "/api/return/alpha?state=47831.x&code=y"],
        ["unlisted port", "/api/return/quiet?state=80.x&code=y"],
        ["authority injection in port", "/api/return/quiet?state=47831@evil.test&code=y"],
        ["authority injection before dot", "/api/return/quiet?state=47831@evil.test.nonce&code=y"],
        ["leading zero in port", "/api/return/quiet?state=047831.x&code=y"],
        ["missing nonce after dot", "/api/return/quiet?state=47831.&code=y"],
        ["missing dot", "/api/return/quiet?state=47831&code=y"],
        ["missing state", "/api/return/quiet?code=y"],
    ])("answers 400 for %s", (_, path) => {
        const res = hit(path);
        expect(res.status).toBe(400);
        expect(res.headers.get("cache-control")).toBe("no-store");
    });
});
