// Every screen is the real view reached the way a person reaches it: a URL, then the clicks and typing that follow.
export type Step = ["type", label: string, value: string] | ["click", text: string];
export interface Screen {
    view: "signin" | "allow" | "account";
    app?: boolean;
    fail?: "social" | "code" | "erase";
    steps?: Step[];
}

const code = (value: string): Step => ["type", "Code", value];
const del: Step[] = [["click", "Delete account"], ["click", "Send me a code"], ["type", "Enter the code", "590316"]];

export const SCREENS: Record<string, Screen> = {
    signin: { view: "signin" },
    "signin-app": { view: "signin", app: true },
    email: { view: "signin", steps: [["type", "Email", "ada@lovelace.dev"]] },
    code: { view: "signin", steps: [["type", "Email", "ada@lovelace.dev"], ["click", "Send me a code"], code("418")] },
    "code-error": {
        view: "signin",
        fail: "code",
        steps: [["type", "Email", "ada@lovelace.dev"], ["click", "Send me a code"], code("418207"), ["click", "Sign in"]],
    },
    "provider-down": { view: "signin", fail: "social", steps: [["click", "Continue with Google"]] },
    allow: { view: "allow", app: true },
    "not-app": { view: "allow" },
    account: { view: "account", app: true },
    "delete-confirm": { view: "account", app: true, steps: del },
    "delete-failed": { view: "account", app: true, fail: "erase", steps: [...del, ["click", "Delete account"]] },
    deleted: { view: "account", app: true, steps: [...del, ["click", "Delete account"]] },
};
