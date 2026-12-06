import { cloudflare } from "@cloudflare/vite-plugin";
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [preact(), cloudflare()],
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
