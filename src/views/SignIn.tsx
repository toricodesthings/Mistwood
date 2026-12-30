import { render } from "preact";
import { useState } from "preact/hooks";
import { appForClient } from "../apps";
import { TOO_MANY, auth } from "../auth";
import { canContinue } from "../consent";
import { transition } from "../transition";
import { Button } from "../ui/primitives/Button";
import { CodeField } from "../ui/CodeField";
import { Field } from "../ui/Field";
import { Mark } from "../ui/Icon";
import { Notice } from "../ui/Notice";
import { ThemeToggle } from "../ui/ThemeToggle";
import { Trail } from "../ui/Trail";

const query = new URLSearchParams(location.search);
const SOCIALS = [
    ["google", "Google"],
    ["github", "GitHub"],
] as const;

export async function resume(signedIn = false) {
    if (signedIn ? query.has("sig") : canContinue(query)) {
        return auth.oauth2.continue({ selected: true });
    }
    // No reload: a new document would flash the bare page and paint the wood again before the walk could start.
    const root = document.getElementById("root")!;
    const account = import("./Account").catch(() => undefined);
    await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-in", fill: "forwards" })
        .finished;
    const page = await account;
    // A deploy since this page loaded has replaced the file: load the new page instead.
    if (!page) {
        location.replace("/");
        return undefined;
    }
    render(null, root);
    root.getAnimations().forEach((a) => a.cancel());
    history.replaceState(null, "", "/");
    page.openAccount(root, true);
    return undefined;
}

// The first touch of the group places the highlight with no slide; moves between buttons glide.
function slideTo(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    const group = event.currentTarget as HTMLElement;
    const index = [...group.children].indexOf((event.target as Element).closest(".provider")!);
    if (index < 0) return;
    group.style.setProperty("--i", String(index));
    if (!group.hasAttribute("data-live")) group.getBoundingClientRect();
    group.setAttribute("data-live", "");
}

const leaveGroup = (event: PointerEvent) => (event.currentTarget as HTMLElement).removeAttribute("data-live");

export function SignIn() {
    const app = appForClient(query.get("client_id"));
    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [sent, setSent] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [errorAt, setErrorAt] = useState<"social" | "email" | "">("");

    const begin = () => {
        setBusy(true);
        setError("");
        setErrorAt("");
    };

    const fail = (status: number | undefined, fallback: string, at: "social" | "email" = "email") => {
        setError(status === 429 ? TOO_MANY : fallback);
        setErrorAt(at);
        setBusy(false);
    };

    const social = async (provider: "google" | "github") => {
        begin();
        const { error: failed } = await auth.signIn.social({ provider, callbackURL: location.href });
        if (failed) fail(failed.status, "Couldn't reach that provider. Try again, or use a code.", "social");
    };

    const sendCode = async (event: SubmitEvent) => {
        event.preventDefault();
        begin();
        const { error: failed } = await auth.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
        if (failed) return fail(failed.status, "Couldn't send a code. Check the address and try again.", "email");
        transition(() => {
            setSent(true);
            setBusy(false);
        });
    };

    const verify = async (event: SubmitEvent) => {
        event.preventDefault();
        begin();
        const { data, error: failed } = await auth.signIn.emailOtp({ email, otp: code });
        if (failed) return fail(failed.status, "That code isn't right or has expired. Check it or ask for a new one.");
        if (!(data as { redirect?: boolean } | null)?.redirect) {
            const next = await resume(true);
            if (next?.error) {
                return fail(next.error.status, "Couldn't finish signing in. Go back to the app and try again.");
            }
        }
    };

    return (
        <main class="page">
            <ThemeToggle />
            <div class="door front">
                {sent ? (
                    <div key="code" class="stack-lg step-enter" style={{ gap: "24px" }}>
                        <div class="stack center">
                            <Mark />
                            <h1>Check your email</h1>
                            <p class="soft">Enter the code we sent to {email}</p>
                        </div>
                        <form
                            class="stack-lg"
                            onSubmit={(event) => {
                                void verify(event);
                            }}
                        >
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
                                onClick={() =>
                                    transition(
                                        () => {
                                            setSent(false);
                                            setCode("");
                                            setError("");
                                            setErrorAt("");
                                        },
                                        () => document.getElementById("email")?.focus(),
                                    )
                                }
                            >
                                Use a different email
                            </Button>
                        </form>
                    </div>
                ) : (
                    <div key="start" class="stack-lg step-enter" style={{ gap: "24px" }}>
                        <div class="stack center">
                            {app ? <Trail app={app} /> : <Mark />}
                            <h1>Sign in to {app ? app.name : "Mistwood"}</h1>
                            <p class="soft">
                                {app ? "with your Mistwood account" : "One account for every app in the wood."}
                            </p>
                        </div>
                        {error && errorAt === "social" && <Notice vt="signin-notice">{error}</Notice>}
                        <div class="stack-lg">
                            <div class="stack provider-group" onPointerOver={slideTo} onPointerLeave={leaveGroup}>
                                {SOCIALS.map(([id, label]) => (
                                    <Button
                                        key={id}
                                        variant="provider"
                                        icon={id}
                                        wide
                                        disabled={busy}
                                        onClick={() => {
                                            void social(id);
                                        }}
                                    >
                                        Continue with {label}
                                    </Button>
                                ))}
                            </div>
                            <div class="divider">or</div>
                            <form
                                class="stack"
                                onSubmit={(event) => {
                                    void sendCode(event);
                                }}
                            >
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
