import { useState } from "preact/hooks";
import { appForClient } from "../apps";
import { auth, notifyRevoke } from "../auth";
import { scopeLines, type Scope } from "../consent";
import { Button } from "../ui/primitives/Button";
import { Icon, Mark, type IconName } from "../ui/Icon";
import { Trail } from "../ui/Trail";

const query = new URLSearchParams(location.search);
const allowedApp = appForClient(query.get("client_id"));

const SCOPE_ICONS: Record<Scope, IconName> = {
    openid: "check",
    profile: "idcard",
    email: "mail",
    offline_access: "refresh",
};

export function Allow({ email }: { email?: string }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    if (!allowedApp) {
        return (
            <main class="page">
                <div class="door">
                    <div class="stack center">
                        <Mark />
                        <h1>This app isn't part of Mistwood</h1>
                        <p class="soft">Go back to the app and try again.</p>
                    </div>
                    <i class="door-frost" aria-hidden="true" />
                </div>
            </main>
        );
    }

    const answer = async (accept: boolean) => {
        setBusy(true);
        setError("");
        const { error: failed } = await auth.oauth2.consent({ accept });
        if (failed) {
            setError("That didn't go through. Go back to the app and try again.");
            setBusy(false);
        }
    };

    const signOut = async () => {
        setBusy(true);
        setError("");
        await notifyRevoke("signed_out");
        const { error: failed } = await auth.signOut();
        if (failed) {
            setError("Couldn't sign out. Try again.");
            setBusy(false);
            return;
        }
        location.replace(`/sign-in${location.search}`);
    };

    return (
        <main class="page">
            <div class="door">
                <div class="stack center">
                    <Trail app={allowedApp} />
                    <h1>Continue to {allowedApp.name}</h1>
                </div>

                <div class="field">
                    <span class="label" id="scopes-label">
                        {allowedApp.name} will be able to
                    </span>
                    <ul class="scopes" aria-labelledby="scopes-label">
                        {scopeLines(query.get("scope") ?? "").map(([scope, line]) => (
                            <li key={scope}>
                                <Icon name={SCOPE_ICONS[scope]} />
                                <span>{line}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                {error && (
                    <div class="notice" role="alert">
                        <Icon name="alert" />
                        <span>{error}</span>
                    </div>
                )}

                <div class="stack">
                    <Button variant="lit" wide disabled={busy} onClick={() => answer(true)}>
                        Allow
                    </Button>
                    <Button wide disabled={busy} onClick={() => answer(false)}>
                        Not now
                    </Button>
                </div>

                <p class="muted">
                    {allowedApp.name} keeps its own data. Mistwood never sees it. You can disconnect {allowedApp.name}{" "}
                    any time from your account.
                </p>

                {email && (
                    <div class="item">
                        <div class="grow">
                            <p class="muted wrap">Signed in as {email}</p>
                        </div>
                        <Button small variant="quiet" disabled={busy} onClick={signOut}>
                            Sign out
                        </Button>
                    </div>
                )}
                <i class="door-frost" aria-hidden="true" />
            </div>
        </main>
    );
}
