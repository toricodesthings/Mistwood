// Copies Cadence's people into a Mistwood branch with the same user IDs, so Cadence's data, grants and files need no remapping.
// Only inserts, in one transaction, and stops before writing anything if a row would clash. A dry run unless --apply.
// Usage: SOURCE_DATABASE_URL=<cadence neondb> TARGET_DATABASE_URL=<mistwood accounts> CADENCE_CLIENT_IDS=<web>,<desktop> \
//        node --experimental-strip-types scripts/import-cadence.ts [--apply]
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { planImport, type AuthAccount, type AuthUser, type Consent } from "./import-plan.ts";

const SCOPES = ["openid", "profile", "email", "offline_access"];
const RESOURCE = process.env.CADENCE_RESOURCE ?? "https://api.cadenceapp.cloud";
const apply = process.argv.includes("--apply");
const clientIds = (process.env.CADENCE_CLIENT_IDS ?? "").split(",").filter(Boolean);
const need = (name: string) => process.env[name] || (console.error(`Set ${name}.`), process.exit(2));

const source = postgres(need("SOURCE_DATABASE_URL"), { ssl: "require", max: 1 });
const target = postgres(need("TARGET_DATABASE_URL"), { ssl: "require", max: 1 });

const readUsers = (sql: postgres.Sql) =>
    sql<
        AuthUser[]
    >`select id, name, email, "emailVerified", image, role, "createdAt", "updatedAt" from neon_auth."user"`;
const readAccounts = (sql: postgres.Sql) =>
    sql<AuthAccount[]>`select id, "accountId", "providerId", "userId", "createdAt", "updatedAt" from neon_auth.account`;

const writeLine = (line: string) => process.stdout.write(`${line.replace(/[\r\n]+/g, " ")}\n`);

try {
    const [users, accounts, mistwoodUsers, mistwoodAccounts, consents] = await Promise.all([
        readUsers(source),
        readAccounts(source),
        readUsers(target),
        readAccounts(target),
        clientIds.length
            ? target<
                  Consent[]
              >`select "userId", "clientId" from neon_auth."oauthConsent" where "clientId" in ${target(clientIds)}`
            : [],
    ]);
    const plan = planImport(
        { users, accounts },
        { users: mistwoodUsers, accounts: mistwoodAccounts, consents },
        clientIds,
    );

    writeLine(
        `Cadence has ${users.length} people. Already in Mistwood: ${plan.alreadyImported}. ` +
            `To add: ${plan.users.length} people, ${plan.accounts.length} sign-in links, ${plan.consents.length} allowed-app records.`,
    );
    if (plan.conflicts.length > 0) {
        console.error(`Stopped: nothing was written.\n${plan.conflicts.join("\n")}`);
        process.exitCode = 1;
    } else if (!apply) {
        console.log("Dry run: nothing was written. Run again with --apply to write.");
    } else {
        const now = new Date();
        const consentRows = plan.consents.map((c) => ({
            id: randomUUID(),
            ...c,
            scopes: target.json(SCOPES),
            resources: target.json([RESOURCE]),
            requestedUserInfoClaims: target.json([]),
            createdAt: now,
            updatedAt: now,
        }));
        // Users first: accounts and consents reference them.
        await target.begin(async (sql) => {
            if (plan.users.length)
                await sql`insert into neon_auth."user" ${sql(plan.users, "id", "name", "email", "emailVerified", "image", "role", "createdAt", "updatedAt")}`;
            if (plan.accounts.length)
                await sql`insert into neon_auth.account ${sql(plan.accounts, "id", "accountId", "providerId", "userId", "createdAt", "updatedAt")}`;
            if (consentRows.length)
                await sql`insert into neon_auth."oauthConsent" ${sql(consentRows, "id", "clientId", "userId", "scopes", "resources", "requestedUserInfoClaims", "createdAt", "updatedAt")}`;
        });
        const after = new Map((await readUsers(target)).map((u) => [u.id, u.email.toLowerCase()]));
        const missing = users.filter((u) => after.get(u.id) !== u.email.toLowerCase());
        if (missing.length > 0) {
            console.error(`Check failed: ${missing.length} people are not in Mistwood with the same ID and email.`);
            process.exitCode = 1;
        } else {
            writeLine(`Done: all ${users.length} people are in Mistwood with their Cadence IDs.`);
        }
    }
} finally {
    await Promise.all([source.end(), target.end()]);
}
