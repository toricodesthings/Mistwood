export type Scope = "openid" | "profile" | "email" | "offline_access";

const LINES: [scope: Scope, line: string][] = [
    ["openid", "Know it's you"],
    ["profile", "See your name and picture"],
    ["email", "See your email address"],
    ["offline_access", "Stay signed in"],
];

export function scopeLines(scope: string): [Scope, string][] {
    const asked = new Set(scope.split(/\s+/));
    return LINES.filter(([name]) => asked.has(name));
}
