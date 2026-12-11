import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

interface RuleContext {
    filename: string;
    report: (descriptor: { messageId: string }) => void;
}
interface LintPlugin {
    rules: Record<string, { create: (ctx: RuleContext) => { Program?: (node: object) => void } }>;
}

function lintFixture(relPath: string): string {
    const dir = mkdtempSync(join(tmpdir(), "mistwood-lint-"));
    const cfg = join(dir, "oxlint.json");
    writeFileSync(
        cfg,
        JSON.stringify({
            jsPlugins: [resolve(ROOT, "tools/oxlint-mistwood.mjs")],
            rules: {
                "mistwood/no-use-effect": "error",
                "mistwood/primitives": "error",
                "mistwood/no-third-party-origins": "error",
                "mistwood/tests-dir": "error",
            },
        }),
    );
    try {
        return execFileSync("pnpm", ["exec", "oxlint", "-c", cfg, "--format", "json", relPath], {
            cwd: ROOT,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
        });
    } catch (error) {
        const out = (error as { stdout?: string }).stdout ?? "";
        if (!out) throw error;
        return out;
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

describe("tools/oxlint-mistwood", () => {
    it("flags useEffect, raw controls, and third-party origins in tests/fixtures/lint-bad.tsx", () => {
        const parsed = JSON.parse(lintFixture("tests/fixtures/lint-bad.tsx")) as {
            diagnostics: Array<{ code: string }>;
        };
        const codes = new Set(parsed.diagnostics.map((d) => d.code));
        expect(codes).toContain("mistwood(no-use-effect)");
        expect(codes).toContain("mistwood(primitives)");
        expect(codes).toContain("mistwood(no-third-party-origins)");
    });

    it("flags test files placed beside source in src/, worker/, or scripts/", async () => {
        const mod = (await import(resolve(ROOT, "tools/oxlint-mistwood.mjs"))) as { default: LintPlugin };
        const reports: string[] = [];
        const visitor = mod.default.rules["tests-dir"].create({
            filename: "/repo/src/views/Bad.test.ts",
            report: ({ messageId }) => reports.push(messageId),
        });
        visitor.Program?.({});
        expect(reports).toEqual(["location"]);
    });
});
