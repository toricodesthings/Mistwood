// Decides what scripts/import-cadence.ts writes. Pure, so tests/import-plan.test.ts can prove it never overwrites.

export interface AuthUser {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
    role: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface AuthAccount {
    id: string;
    accountId: string;
    providerId: string;
    userId: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface Consent {
    userId: string;
    clientId: string;
}

export interface ImportPlan {
    users: AuthUser[];
    accounts: AuthAccount[];
    consents: Consent[];
    alreadyImported: number;
    conflicts: string[];
}

/** Password accounts are dropped: Mistwood has no passwords, and the same email signs in with a code. */
export const SIGN_IN_PROVIDERS = ["google", "github"];

const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function planImport(
    source: { users: AuthUser[]; accounts: AuthAccount[] },
    target: { users: AuthUser[]; accounts: AuthAccount[]; consents: Consent[] },
    clientIds: string[],
): ImportPlan {
    const targetById = new Map(target.users.map((user) => [user.id, user]));
    const conflicts: string[] = [];
    const users: AuthUser[] = [];
    const kept = new Set<string>();
    let alreadyImported = 0;

    for (const user of source.users) {
        const sameId = targetById.get(user.id);
        if (sameId && sameEmail(sameId.email, user.email)) {
            alreadyImported++;
            kept.add(user.id);
        } else if (sameId) {
            conflicts.push(`${user.id}: this ID belongs to a different email in Mistwood`);
        } else if (target.users.some((other) => sameEmail(other.email, user.email))) {
            conflicts.push(`${user.id}: this email already has a different Mistwood account`);
        } else {
            users.push(user);
            kept.add(user.id);
        }
    }

    const accounts: AuthAccount[] = [];
    for (const account of source.accounts) {
        if (!kept.has(account.userId) || !SIGN_IN_PROVIDERS.includes(account.providerId)) continue;
        const owner = target.accounts.find(
            (other) => other.providerId === account.providerId && other.accountId === account.accountId,
        );
        if (!owner) accounts.push(account);
        else if (owner.userId !== account.userId) {
            conflicts.push(`${account.userId}: its ${account.providerId} sign-in belongs to another Mistwood account`);
        }
    }

    const consents = [...kept].flatMap((userId) =>
        clientIds
            .filter((clientId) => !target.consents.some((c) => c.userId === userId && c.clientId === clientId))
            .map((clientId) => ({ userId, clientId })),
    );

    return { users, accounts, consents, alreadyImported, conflicts };
}
