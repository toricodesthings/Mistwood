import { describe, expect, it } from "vitest";
import { planImport, type AuthAccount, type AuthUser } from "../../../scripts/import-plan";

const at = new Date("2026-11-22T00:00:00Z");
const user = (id: string, email: string): AuthUser => ({
    id,
    name: id,
    email,
    emailVerified: true,
    image: null,
    role: "user",
    createdAt: at,
    updatedAt: at,
});
const account = (userId: string, providerId: string, accountId: string): AuthAccount => ({
    id: `${userId}-${providerId}`,
    accountId,
    providerId,
    userId,
    createdAt: at,
    updatedAt: at,
});

const ada = user("u-ada", "ada@example.com");
const bo = user("u-bo", "bo@example.com");
const source = {
    users: [ada, bo],
    accounts: [account("u-ada", "google", "g-1"), account("u-bo", "credential", "u-bo")],
};
const empty = { users: [], accounts: [], consents: [] };

describe("planImport", () => {
    it("copies every user with the same ID, drops password accounts, and records each app as allowed", () => {
        const plan = planImport(source, empty, ["web", "desktop"]);
        expect(plan.users.map((u) => u.id)).toEqual(["u-ada", "u-bo"]);
        expect(plan.accounts.map((a) => a.providerId)).toEqual(["google"]);
        expect(plan.consents).toHaveLength(4);
        expect(plan.conflicts).toEqual([]);
    });

    it("does nothing the second time", () => {
        const first = planImport(source, empty, ["web"]);
        const plan = planImport(source, { users: first.users, accounts: first.accounts, consents: first.consents }, [
            "web",
        ]);
        expect(plan).toEqual({ users: [], accounts: [], consents: [], alreadyImported: 2, conflicts: [] });
    });

    it("matches emails without caring about case", () => {
        const plan = planImport(source, { ...empty, users: [user("u-ada", "ADA@example.com")] }, []);
        expect(plan.alreadyImported).toBe(1);
        expect(plan.conflicts).toEqual([]);
    });

    it("reports an email already used by another Mistwood account, and never plans to write it", () => {
        const plan = planImport(source, { ...empty, users: [user("u-other", "ada@example.com")] }, ["web"]);
        expect(plan.conflicts).toHaveLength(1);
        expect(plan.users.map((u) => u.id)).toEqual(["u-bo"]);
        expect(plan.accounts).toEqual([]);
        expect(plan.consents.map((c) => c.userId)).toEqual(["u-bo"]);
    });

    it("reports an ID that belongs to a different email", () => {
        const plan = planImport(source, { ...empty, users: [user("u-ada", "someone@example.com")] }, []);
        expect(plan.conflicts).toHaveLength(1);
    });

    it("reports a provider sign-in already linked to another Mistwood account", () => {
        const plan = planImport(source, { ...empty, accounts: [account("u-other", "google", "g-1")] }, []);
        expect(plan.conflicts).toHaveLength(1);
        expect(plan.accounts).toEqual([]);
    });
});
