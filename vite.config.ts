import { readFileSync } from "node:fs";
import { cloudflare } from "@cloudflare/vite-plugin";
import preact from "@preact/preset-vite";
import { defineConfig, type HtmlTagDescriptor } from "vite";
import { markBeyond } from "./src/crop.ts";
import { compactPaths, flatOpacity } from "./src/svg-path.ts";
import { COMPOSITION, paint } from "./src/wood.ts";

const woodHtml = markBeyond(flatOpacity(compactPaths(paint(COMPOSITION))));
const logoSvg = readFileSync("src/assets/mistwood-logo.svg", "utf8");
const logoLightSvg = readFileSync("src/assets/mistwood-logo-light.svg", "utf8");

export default defineConfig({
    // Keep preact-iso unbundled in dev so it shares Preact's hook instance.
    optimizeDeps: { exclude: ["preact-iso"] },
    plugins: [
        preact(),
        cloudflare(),
        {
            name: "public-logo",
            configureServer(server) {
                server.middlewares.use((req, res, next) => {
                    const pathname = req.url?.split("?")[0];
                    if (pathname === "/mistwood-logo.svg") {
                        res.setHeader("content-type", "image/svg+xml");
                        return res.end(logoSvg);
                    }
                    if (pathname === "/mistwood-logo-light.svg") {
                        res.setHeader("content-type", "image/svg+xml");
                        return res.end(logoLightSvg);
                    }
                    return next();
                });
            },
            generateBundle() {
                if (this.environment.name === "client") {
                    this.emitFile({ type: "asset", fileName: "mistwood-logo.svg", source: logoSvg });
                    this.emitFile({ type: "asset", fileName: "mistwood-logo-light.svg", source: logoLightSvg });
                }
            },
        },
        {
            name: "wood",
            transformIndexHtml: {
                order: "post",
                // The scene's own entry loads ahead of the app bundle, so the opening never waits on it.
                handler(html, { bundle }) {
                    const entry = Object.values(bundle ?? {}).find((c) => c.type === "chunk" && c.name === "scene");
                    const src = entry?.type === "chunk" ? entry.fileName : "src/scene.ts";
                    const preloads = entry?.type === "chunk" ? entry.imports.filter((f) => !html.includes(f)) : [];
                    // Early, so account pages don't find it late, but behind all that the sign-in form needs.
                    const account = Object.values(bundle ?? {}).find((c) => c.type === "chunk" && c.name === "Account");
                    const tags: HtmlTagDescriptor[] = [
                        {
                            tag: "script",
                            attrs: { type: "module", crossorigin: true, src: `/${src}` },
                            injectTo: "head-prepend",
                        },
                        ...preloads.map((f): HtmlTagDescriptor => ({
                            tag: "link",
                            attrs: { rel: "modulepreload", crossorigin: true, href: `/${f}` },
                            injectTo: "head-prepend",
                        })),
                        ...(account
                            ? [
                                  {
                                      tag: "link",
                                      attrs: {
                                          rel: "modulepreload",
                                          crossorigin: true,
                                          fetchpriority: "low",
                                          href: `/${account.fileName}`,
                                      },
                                      injectTo: "head-prepend",
                                  } satisfies HtmlTagDescriptor,
                              ]
                            : []),
                    ];
                    return {
                        // Last, so the form is in place and working while the wood is still downloading.
                        html: html.replace("</body>", () => `${woodHtml}</body>`),
                        tags,
                    };
                },
            },
        },
    ],
    environments: {
        client: {
            build: {
                rollupOptions: {
                    input: { index: "index.html", privacy: "privacy.html", terms: "terms.html", scene: "src/scene.ts" },
                },
            },
        },
    },
});
