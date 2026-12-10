import { describe, expect, it } from "vitest";
import { cropSquare } from "../../src/avatar";

describe("cropSquare", () => {
    it("shows the whole short side at zoom 1, centred on the long side", () => {
        expect(cropSquare(400, 200, 1, 200, 100)).toEqual({ size: 200, sx: 100, sy: 0 });
    });
    it("halves the window at zoom 2", () => {
        expect(cropSquare(400, 200, 2, 200, 100).size).toBe(100);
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
