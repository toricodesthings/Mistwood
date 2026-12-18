export type Scope = "openid" | "profile" | "email" | "offline_access";

const LINES: [scope: Scope, line: string][] = [
    ["openid", "Know it's you"],
    ["profile", "See your name and picture"],
    ["email", "See your email address"],
    ["offline_access", "Stay signed in"],
];

/** A signed OAuth request may skip the sign-in page unless the app asked for a fresh sign-in. */
export function canContinue(query: URLSearchParams): boolean {
    return query.has("sig") && !/\b(login|create)\b/.test(query.get("prompt") ?? "");
}

/** Back from a provider on the way to an app: the page only hands over, so the Worker serves it without the wood. */
export function inTransit(query: URLSearchParams): boolean {
    return Boolean(query.get("neon_auth_session_verifier")) && query.has("sig");
}

export function scopeLines(scope: string): [Scope, string][] {
    const asked = new Set(scope.split(/\s+/));
    return LINES.filter(([name]) => asked.has(name));
}
