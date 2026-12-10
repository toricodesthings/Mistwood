import { defineConfig } from "drizzle-kit";

process.loadEnvFile(".dev.vars");
const prod = process.env.DB_TARGET === "prod";

export default defineConfig({
    schema: "./worker/db/schema.ts",
    out: "./drizzle",
    dialect: "postgresql",
    schemaFilter: ["public"],
    dbCredentials: {
        url: (prod ? process.env.PROD_MANAGEMENT_DATABASE_URL : process.env.MANAGEMENT_DATABASE_URL)!,
    },
});
