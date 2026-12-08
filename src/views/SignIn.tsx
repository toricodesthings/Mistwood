import { useState } from "preact/hooks";
import { appForClient } from "../apps";
import { TOO_MANY, auth } from "../auth";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";

const query = new URLSearchParams(location.search);

export async function resume() {
    if (query.has("sig") && !/\b(login|create)\b/.test(query.get("prompt") ?? "")) {
        return auth.oauth2.continue({ selected: true });
    }
    location.replace("/");
    return undefined;
}

export function SignIn() {
    const app = appForClient(query.get("client_id"));
    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [sent, setSent] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const fail = (status: number | undefined, fallback: string) => {
        setError(status === 429 ? TOO_MANY : fallback);
        setBusy(false);
    };

    const social = async (provider: "google" | "github") => {
        setBusy(true);
        setError("");
        const { error: failed } = await auth.signIn.social({ provider, callbackURL: location.href });
        if (failed) fail(failed.status, "Couldn't reach that provider. Try again, or use a code.");
    };

    const sendCode = async (event: SubmitEvent) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        const { error: failed } = await auth.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
        if (failed) return fail(failed.status, "Couldn't send a code. Check the address and try again.");
        setSent(true);
        setBusy(false);
    };

    const verify = async (event: SubmitEvent) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        const { data, error: failed } = await auth.signIn.emailOtp({ email, otp: code });
        if (failed) return fail(failed.status, "That code isn't right or has expired. Check it or ask for a new one.");
        if (!(data as { redirect?: boolean } | null)?.redirect) {
            const next = await resume();
            if (next?.error) {
                return fail(next.error.status, "Couldn't finish signing in. Go back to the app and try again.");
            }
        }
    };

    return (
        <main class="page">
            <div class="door">
                <div class="stack">
                    <h1>{app ? `Sign in to continue to ${app.name}` : "Sign in to Mistwood"}</h1>
                    <p class="soft">One account for every app in the wood.</p>
                </div>

                {sent ? (
                    <form class="stack-lg" onSubmit={verify}>
                        <Field
                            id="code"
                            label={`Enter the code we sent to ${email}`}
                            value={code}
                            onInput={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
                            autocomplete="one-time-code"
                            inputmode="numeric"
                            maxLength={6}
                            required
                            autofocus
                            error={error}
                        />
                        <Button variant="lit" type="submit" wide disabled={busy || code.length < 6}>
                            Sign in
                        </Button>
                        <Button
                            variant="quiet"
                            wide
                            onClick={() => {
                                setSent(false);
                                setCode("");
                                setError("");
                            }}
                        >
                            Use a different email
                        </Button>
                    </form>
                ) : (
                    <div class="stack-lg">
                        <div class="stack">
                            <Button wide disabled={busy} onClick={() => social("google")}>
                                Continue with Google
                            </Button>
                            <Button wide disabled={busy} onClick={() => social("github")}>
                                Continue with GitHub
                            </Button>
                        </div>
                        <div class="divider">or</div>
                        <form class="stack" onSubmit={sendCode}>
                            <Field
                                id="email"
                                label="Email"
                                type="email"
                                value={email}
                                onInput={setEmail}
                                autocomplete="email"
                                required
                                error={error}
                            />
                            <Button variant="lit" type="submit" wide disabled={busy}>
                                Send me a code
                            </Button>
                        </form>
                    </div>
                )}

                <p class="muted">
                    Signing in for the first time creates your Mistwood account. By continuing you agree to the{" "}
                    <a href="/terms">Terms</a> and <a href="/privacy">Privacy</a>.
                </p>
            </div>
        </main>
    );
}
