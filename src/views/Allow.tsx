import { useState } from "preact/hooks";
import { appForClient } from "../apps";
import { auth, notifyRevoke } from "../auth";
import { scopeLines } from "../consent";
import { Button } from "../ui/Button";

const query = new URLSearchParams(location.search);
const allowedApp = appForClient(query.get("client_id"));

export function Allow({ email }: { email?: string }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    if (!allowedApp) {
        return (
            <main class="page">
                <div class="door">
                    <h1>This app isn't part of Mistwood</h1>
                    <p class="soft">Go back to the app and try again.</p>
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
                <div class="stack">
                    <h1>{allowedApp.name} wants to use your Mistwood account</h1>
                    <p class="soft">It will be able to:</p>
                </div>
                <ul class="stack scopes">
                    {scopeLines(query.get("scope") ?? "").map((line) => (
                        <li key={line}>{line}</li>
                    ))}
                </ul>
                {error && (
                    <p class="error" role="alert">
                        {error}
                    </p>
                )}
                <div class="stack">
                    <Button variant="lit" wide disabled={busy} onClick={() => answer(true)}>
                        Allow
                    </Button>
                    <Button variant="quiet" wide disabled={busy} onClick={() => answer(false)}>
                        Not now
                    </Button>
                </div>
                {email && (
                    <div class="row">
                        <div class="muted">Signed in as {email}</div>
                        <Button small variant="quiet" disabled={busy} onClick={signOut}>
                            Sign out
                        </Button>
                    </div>
                )}
            </div>
        </main>
    );
}
