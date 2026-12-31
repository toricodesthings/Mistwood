import { afterEach, describe, expect, it, vi } from "vitest";
import { AVATAR_SIZE, cropSquare, toWebp } from "../../src/avatar";

describe("cropSquare", () => {
    it("shows the whole short side at zoom 1, centred on the long side", () => {
        expect(cropSquare(400, 200, 1, 200, 100)).toEqual({ size: 200, sx: 100, sy: 0 });
    });
    it("keeps the window inside the picture", () => {
        expect(cropSquare(400, 200, 2, -50, 900)).toEqual({ size: 100, sx: 0, sy: 100 });
        expect(cropSquare(400, 200, 2, 900, 0)).toEqual({ size: 100, sx: 300, sy: 0 });
    });
    it("caps zoom at the maximum and floors it at 1", () => {
        expect(cropSquare(200, 200, 99, 100, 100).size).toBe(50);
        expect(cropSquare(200, 200, 0.2, 100, 100).size).toBe(200);
    });
});

describe("toWebp", () => {
    afterEach(() => vi.unstubAllGlobals());

    const encode = (blob: Blob | null) => {
        const drawImage = vi.fn();
        const canvas = { getContext: () => ({ drawImage }), toBlob: (done: (b: Blob | null) => void) => done(blob) };
        vi.stubGlobal("document", { createElement: () => canvas });
        const img = {} as HTMLImageElement;
        return { drawImage, img, picture: toWebp(img, { sx: 10, sy: 20, size: 300 }) };
    };

    it("draws only the chosen square, at the saved size", async () => {
        const webp = new Blob(["x"], { type: "image/webp" });
        const { drawImage, img, picture } = encode(webp);
        expect(await picture).toBe(webp);
        expect(drawImage).toHaveBeenCalledWith(img, 10, 20, 300, 300, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    });

    it.each([
        ["hands back PNG", new Blob(["x"], { type: "image/png" })],
        ["can't encode at all", null],
    ])("refuses when the browser %s", async (_, blob) => {
        await expect(encode(blob).picture).rejects.toThrow("webp unsupported");
    });
});
