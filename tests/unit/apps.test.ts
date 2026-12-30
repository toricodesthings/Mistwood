import { describe, expect, it } from "vitest";
import { APPS, appForClient, appRows, connectedApps } from "../../src/apps";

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
        ).toEqual([
            { key: check.id, name: check.name, color: check.color, logo: check.logo, consentIds: ["c1", "c2"] },
        ]);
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

describe("appRows", () => {
    const cadence = APPS.find((app) => app.id === "cadence")!;
    const wisp = APPS.find((app) => app.id === "wisp")!;

    it("lists Cadence and Wisp with no consents when nothing is connected", () => {
        expect(appRows([]).map(({ key, consentIds, tryUrl }) => [key, consentIds, tryUrl])).toEqual([
            ["cadence", [], cadence.tryUrl],
            ["wisp", [], undefined],
        ]);
    });

    it("uses the connected row for Wisp once connected", () => {
        const rows = appRows(connectedApps([{ id: "c1", clientId: wisp.clientIds[0] }]));
        expect(rows.find((row) => row.key === "wisp")).toMatchObject({
            key: "wisp",
            name: "Wisp",
            logo: wisp.logo,
            consentIds: ["c1"],
        });
    });

    it("uses the connected row for a listed app and keeps other connected apps after it", () => {
        const rows = appRows(
            connectedApps([
                { id: "c1", clientId: APPS[0].clientIds[0] },
                { id: "c2", clientId: cadence.clientIds[0] },
            ]),
        );
        expect(rows.map(({ key, consentIds }) => [key, consentIds])).toEqual([
            ["cadence", ["c2"]],
            ["wisp", []],
            ["check", ["c1"]],
        ]);
    });
});
