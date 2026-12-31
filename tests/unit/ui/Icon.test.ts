import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");

it.each(["src/assets/mistwood-logo.svg", "src/assets/mistwood-logo-light.svg", "public/favicon.svg"])(
    "%s stands alone and passes the page's CSP when inlined",
    (file) => {
        const svg = read(file);
        expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox=/);
        expect(svg).not.toMatch(/<style|<script|\son\w+=|(?:href|src)="(?!#)|url\((?!#)/);
        const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
        expect(new Set(ids).size).toBe(ids.length);
        for (const [, id] of svg.matchAll(/(?:href="|url\()#([^")]+)/g)) expect(ids).toContain(id);
    },
);

it.each(["index.html", "privacy.html", "terms.html"])("%s links the favicon", (page) => {
    expect(read(page)).toContain('href="/favicon.svg"');
});
