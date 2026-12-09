import { describe, expect, it } from "vitest";
import { deviceKind, deviceLabel } from "../../src/device";

describe("deviceLabel", () => {
    it.each([
        ["Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:130.0) Gecko/20100101 Firefox/130.0", "Firefox · Windows"],
        [
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
            "Safari · iPhone",
        ],
        [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0",
            "Edge · Windows",
        ],
        [
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
            "Chrome · Android",
        ],
        [
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
            "Safari · Mac",
        ],
    ])("labels %#", (ua, label) => expect(deviceLabel(ua)).toBe(label));

    it("falls back when nothing is recognised", () => {
        expect(deviceLabel("")).toBe("Unknown device");
    });
});

describe("deviceKind", () => {
    it("identifies phones vs desktop monitors", () => {
        expect(deviceKind("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)")).toBe("phone");
        expect(deviceKind("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe("phone");
        expect(deviceKind("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("monitor");
        expect(deviceKind("")).toBe("monitor");
    });
});
