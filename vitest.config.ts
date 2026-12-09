import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        coverage: {
            provider: "v8",
            include: ["src/**/*.{ts,tsx}", "worker/**/*.ts", "scripts/**/*.ts"],
            // Top-level scripts that need a live database or a browser; their logic lives in import-plan.ts.
            exclude: ["scripts/import-cadence.ts", "scripts/try-sign-in.ts"],
            reporter: ["text-summary", "html", "lcov"],
        },
        projects: [
            { test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
            { test: { name: "integration", include: ["tests/integration/**/*.test.ts"] } },
        ],
    },
});
