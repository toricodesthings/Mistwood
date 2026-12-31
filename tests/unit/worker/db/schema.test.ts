import { readFileSync } from "node:fs";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api";
import { getTableConfig } from "drizzle-orm/pg-core";
import { expect, it } from "vitest";
import { profilePicture } from "../../../../worker/db/schema";
import { MAX_PICTURE_BYTES } from "../../../../worker/picture";

const read = (path: string) =>
    JSON.parse(readFileSync(new URL(`../../../../drizzle/meta/${path}`, import.meta.url), "utf8"));

it("has a migration for everything in the schema", async () => {
    const { idx } = read("_journal.json").entries.at(-1);
    const migrated = read(`${String(idx).padStart(4, "0")}_snapshot.json`);
    const schema = generateDrizzleJson({ profilePicture }, migrated.id, ["public"]);
    expect(await generateMigration(migrated, schema)).toEqual([]);
});

it("takes every picture the Worker lets through", () => {
    const { queryChunks } = getTableConfig(profilePicture).checks[0].value;
    expect(JSON.stringify(queryChunks.at(-1))).toContain(`<= ${MAX_PICTURE_BYTES}`);
});
