import { cloudflare } from "@cloudflare/vite-plugin";
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";
import { COMPOSITION, paint } from "./src/wood.ts";

const scene = paint(COMPOSITION);

export default defineConfig({
    // Keep preact-iso unbundled in dev so it shares Preact's hook instance.
    optimizeDeps: { exclude: ["preact-iso"] },
    plugins: [
        preact(),
        cloudflare(),
        {
            name: "wood",
            transformIndexHtml: (html) => html.replace('<div id="root">', `${scene}<div id="root">`),
        },
    ],
    environments: {
        client: {
            build: {
                rollupOptions: {
                    input: { index: "index.html", privacy: "privacy.html", terms: "terms.html" },
                },
            },
        },
    },
});
