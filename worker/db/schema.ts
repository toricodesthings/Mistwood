import { customType, pgSchema, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { check } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({ dataType: () => "bytea" });

// Neon owns neon_auth; this stub is only here to point the foreign key at it and is never migrated.
const authUser = pgSchema("neon_auth").table("user", { id: uuid("id").primaryKey() });

// Mistwood's only table (manifesto §2): one profile picture per user, nothing else.
export const profilePicture = pgTable(
    "profile_picture",
    {
        userId: uuid("user_id")
            .primaryKey()
            .references(() => authUser.id, { onDelete: "cascade" }),
        webp: bytea("webp").notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [check("profile_picture_webp_size", sql`octet_length(${t.webp}) <= 65536`)],
);
