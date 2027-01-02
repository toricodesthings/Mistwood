import { fileURLToPath } from "node:url";
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("../../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures.ts", import.meta.url));

// Wireframes run the real app code; only src/auth.ts is swapped for fixtures, so no backend is needed.
export default defineConfig({
    root,
    configFile: false,
    optimizeDeps: { exclude: ["preact-iso"] },
    plugins: [
        preact(),
        {
            name: "wireframe-auth",
            enforce: "pre",
            resolveId: (id, importer) => (/(^|\/)auth$/.test(id) && importer?.includes("/src/") ? fixtures : undefined),
        },
    ],
    server: { host: "127.0.0.1", port: 8766, strictPort: true },
});
