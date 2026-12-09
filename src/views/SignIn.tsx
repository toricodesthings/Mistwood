import { useState } from "preact/hooks";
import { appForClient } from "../apps";
import { TOO_MANY, auth } from "../auth";
import { Button } from "../ui/primitives/Button";
import { CodeField } from "../ui/CodeField";
import { Field } from "../ui/Field";
import { Icon, Mark } from "../ui/Icon";
import { Trail } from "../ui/Trail";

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
    const [errorAt, setErrorAt] = useState<"social" | "email" | "">("");

    const fail = (status: number | undefined, fallback: string, at: "social" | "email" = "email") => {
        setError(status === 429 ? TOO_MANY : fallback);
        setErrorAt(at);
        setBusy(false);
    };

    const social = async (provider: "google" | "github") => {
        setBusy(true);
        setError("");
        setErrorAt("");
        const { error: failed } = await auth.signIn.social({ provider, callbackURL: location.href });
        if (failed) fail(failed.status, "Couldn't reach that provider. Try again, or use a code.", "social");
    };

    const sendCode = async (event: SubmitEvent) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        setErrorAt("");
        const { error: failed } = await auth.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
        if (failed) return fail(failed.status, "Couldn't send a code. Check the address and try again.", "email");
        setSent(true);
        setBusy(false);
    };

    const verify = async (event: SubmitEvent) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        setErrorAt("");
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
                {sent ? (
                    <div key="code" class="stack-lg step-enter" style={{ gap: "24px" }}>
                        <div class="stack center">
                            <Mark />
                            <h1>Check your email</h1>
                            <p class="soft">Enter the code we sent to {email}</p>
                        </div>

                        <form class="stack-lg" onSubmit={verify}>
                            <CodeField
                                id="code"
                                label="Code"
                                hideLabel
                                value={code}
                                onInput={setCode}
                                autofocus
                                error={error}
                            />
                            <Button variant="lit" type="submit" wide disabled={busy || code.length < 6}>
                                Sign in
                            </Button>
                            <Button
                                variant="quiet"
                                icon="back"
                                wide
                                onClick={() => {
                                    setSent(false);
                                    setCode("");
                                    setError("");
                                    setErrorAt("");
                                }}
                            >
                                Use a different email
                            </Button>
                        </form>
                    </div>
                ) : (
                    <div key="start" class="stack-lg step-enter" style={{ gap: "24px" }}>
                        <div class="stack center">
                            {app ? (
                                <>
                                    <Trail app={app} />
                                    <h1>Sign in to {app.name}</h1>
                                    <p class="soft">with your Mistwood account</p>
                                </>
                            ) : (
                                <>
                                    <Mark />
                                    <h1>Sign in to Mistwood</h1>
                                    <p class="soft">One account for every app in the wood.</p>
                                </>
                            )}
                        </div>

                        {error && errorAt === "social" && (
                            <div class="notice" role="alert">
                                <Icon name="alert" />
                                <span>{error}</span>
                            </div>
                        )}

                        <div class="stack-lg">
                            <div class="stack">
                                <Button icon="google" wide disabled={busy} onClick={() => social("google")}>
                                    Continue with Google
                                </Button>
                                <Button icon="github" wide disabled={busy} onClick={() => social("github")}>
                                    Continue with GitHub
                                </Button>
                            </div>
                            <div class="divider">or</div>
                            <form class="stack" onSubmit={sendCode}>
                                <Field
                                    id="email"
                                    label="Email"
                                    type="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onInput={setEmail}
                                    autocomplete="email"
                                    required
                                    error={errorAt === "email" ? error : undefined}
                                />
                                <Button variant="lit" type="submit" wide disabled={busy}>
                                    Send me a code
                                </Button>
                            </form>
                        </div>
                    </div>
                )}

                <p class="muted">
                    Signing in for the first time creates your Mistwood account. By continuing you agree to the{" "}
                    <a href="/terms">Terms</a> and <a href="/privacy">Privacy</a>.
                </p>
                <i class="door-frost" aria-hidden="true" />
            </div>
        </main>
    );
}
