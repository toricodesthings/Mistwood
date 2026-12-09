import { describe, expect, it } from "vitest";
import { APPS, appForClient, connectedApps } from "../../src/apps";

describe("appForClient", () => {
    it("finds an app by any of its branch client IDs", () => {
        for (const app of APPS) for (const id of app.clientIds) expect(appForClient(id)).toBe(app);
    });

    it("returns undefined for unknown, empty or missing IDs", () => {
        expect(appForClient("nope")).toBeUndefined();
        expect(appForClient("")).toBeUndefined();
        expect(appForClient(null)).toBeUndefined();
    });
});

describe("connectedApps", () => {
    const [check] = APPS;
    const known = check.clientIds[0];

    it("shows an app once, holding every one of its consents", () => {
        expect(
            connectedApps([
                { id: "c1", clientId: known },
                { id: "c2", clientId: known },
            ]),
        ).toEqual([{ key: check.id, name: check.name, color: check.color, consentIds: ["c1", "c2"] }]);
    });

    it("keeps unknown clients apart under a neutral name", () => {
        expect(
            connectedApps([
                { id: "c1", clientId: "x" },
                { id: "c2", clientId: "y" },
            ]).map(({ key, name }) => [key, name]),
        ).toEqual([
            ["x", "An app"],
            ["y", "An app"],
        ]);
    });
});
