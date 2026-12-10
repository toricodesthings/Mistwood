import { describe, expect, it } from "vitest";
import { parseChangelog } from "../../src/changelog";

describe("parseChangelog", () => {
    it("reads versions, dates, kinds and bullets, and skips empty releases", () => {
        const md = [
            "# Changelog",
            "intro text",
            "## [Unreleased]",
            "",
            "- Loose bullet",
            "## [1.0.0] - 2026-12-09",
            "### Added",
            "- One",
            "- Two",
            "### Fixed",
            "- Three",
            "## [0.9.0] - 2026-01-01",
        ].join("\n");
        expect(parseChangelog(md)).toEqual([
            { version: "Unreleased", date: undefined, groups: [{ items: ["Loose bullet"] }] },
            {
                version: "1.0.0",
                date: "2026-12-09",
                groups: [
                    { kind: "Added", items: ["One", "Two"] },
                    { kind: "Fixed", items: ["Three"] },
                ],
            },
        ]);
    });
});
