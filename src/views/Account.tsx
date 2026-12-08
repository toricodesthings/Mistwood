import { useState } from "preact/hooks";
import { connectedApps } from "../apps";
import { TOO_MANY, auth, notifyRevoke, type Consent, type DeviceSession, type SessionUser } from "../auth";
import { deviceLabel } from "../device";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";

export interface AccountData {
    user: SessionUser;
    sessionId: string;
    linked: string[];
    sessions: DeviceSession[];
    consents: Consent[];
    partial?: boolean;
}

const PROVIDERS = [
    { id: "google", name: "Google" },
    { id: "github", name: "GitHub" },
];

// All four reads start together; nothing waits on another.
export async function loadAccount(): Promise<AccountData | undefined> {
    const [session, accounts, sessions, consents] = await Promise.all([
        auth.getSession(),
        auth.listAccounts(),
        auth.listSessions(),
        auth.oauth2.getConsents(),
    ]);
    if (!session.data) return undefined;
    return {
        user: session.data.user,
        sessionId: session.data.session.id,
        linked: (accounts.data ?? []).map((account) => account.providerId),
        sessions: sessions.data ?? [],
        consents: consents.data ?? [],
        partial: Boolean(accounts.error || sessions.error || consents.error),
    };
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
];

function activeAgo(time: string | Date): string {
    const elapsed = new Date(time).getTime() - Date.now();
    const [unit, size] = UNITS.find(([, ms]) => Math.abs(elapsed) >= ms) ?? ["minute", 60_000];
    return `Active ${new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(Math.round(elapsed / size), unit)}`;
}

type Phase = "idle" | "confirm" | "sent" | "gone";

export function Account({ initial }: { initial: AccountData }) {
    const [data, setData] = useState(initial);
    const [name, setName] = useState(initial.user.name);
    const [phase, setPhase] = useState<Phase>("idle");
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [failedImage, setFailedImage] = useState<string | null>(null);
    const { user, sessionId, linked, sessions, consents, partial } = data;

    const refresh = async () => {
        const next = await loadAccount();
        if (next) setData(next);
        else location.replace("/sign-in");
    };
    const run = async (action: Promise<{ error: { status: number } | null }>, fallback: string) => {
        setBusy(true);
        setActionError("");
        const { error: failed } = await action;
        if (failed) {
            setActionError(failed.status === 429 ? TOO_MANY : fallback);
            setBusy(false);
            return;
        }
        await refresh();
        setBusy(false);
    };

    const signOutHere = async () => {
        setBusy(true);
        setActionError("");
        await notifyRevoke("signed_out");
        const { error: failed } = await auth.signOut();
        if (failed) {
            setActionError(failed.status === 429 ? TOO_MANY : "Couldn't sign out. Try again.");
            setBusy(false);
            return;
        }
        location.replace("/sign-in");
    };

    const disconnectApp = async (key: string, consentIds: string[]) => {
        setBusy(true);
        setActionError("");
        const results = await Promise.all(consentIds.map((id) => auth.oauth2.deleteConsent({ id })));
        const failed = results.find((result) => result.error)?.error;
        if (failed) {
            setActionError(failed.status === 429 ? TOO_MANY : "Couldn't disconnect that app. Try again.");
            await refresh();
            setBusy(false);
            return;
        }
        await notifyRevoke("disconnected", key);
        await refresh();
        setBusy(false);
    };

    const sendCode = async () => {
        setBusy(true);
        setError("");
        const { error: failed } = await auth.emailOtp.sendVerificationOtp({ email: user.email, type: "sign-in" });
        setBusy(false);
        if (failed) return setError(failed.status === 429 ? TOO_MANY : "Couldn't send a code. Try again in a minute.");
        setPhase("sent");
    };

    const deleteAccount = async (event: SubmitEvent) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        const response = await fetch("/api/account/delete", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ otp: code }),
        }).catch(() => undefined);
        setBusy(false);
        if (response?.status === 204) return setPhase("gone");
        if (response?.status === 429) return setError(TOO_MANY);
        if (response?.status === 403)
            return setError("That code isn't right or has expired. Check it or ask for a new one.");
        if (response?.status === 502) {
            const { failed = [] } = (await response.json().catch(() => ({}))) as { failed?: string[] };
            return setError(
                failed.length > 0
                    ? `${failed.join(", ")} didn't finish erasing. Nothing was deleted from Mistwood. Try again in a minute.`
                    : "Mistwood couldn't finish deleting your account. Try again in a minute.",
            );
        }
        setError("Deleting isn't available right now. Try again in a minute.");
    };

    if (phase === "gone") {
        return (
            <main class="page">
                <div class="door">
                    <h1>Your Mistwood account is deleted</h1>
                    <p class="soft">Every app erased your data first, then Mistwood forgot you. Take care.</p>
                </div>
            </main>
        );
    }

    const connected = connectedApps(consents);
    const connectedNames = connected.map((app) => app.name);

    return (
        <main class="page">
            <div class="door">
                <div class="head">
                    {user.image && failedImage !== user.image ? (
                        <img
                            class="avatar"
                            src={user.image}
                            alt=""
                            width="56"
                            height="56"
                            referrerpolicy="no-referrer"
                            onError={() => setFailedImage(user.image ?? null)}
                        />
                    ) : (
                        <div class="avatar" aria-hidden="true">
                            {user.name.slice(0, 1).toUpperCase()}
                        </div>
                    )}
                    <div class="stack head-meta">
                        <h1>{user.name}</h1>
                        <p class="muted wrap">{user.email}</p>
                    </div>
                    <Button small variant="quiet" disabled={busy} onClick={signOutHere}>
                        Sign out
                    </Button>
                </div>

                {(actionError || partial) && (
                    <p class="error" role="alert">
                        {actionError || "Some account details couldn't load. Reload to try again."}
                    </p>
                )}

                <form
                    class="stack"
                    onSubmit={(event) => {
                        event.preventDefault();
                        run(auth.updateUser({ name: name.trim() }), "Couldn't save your name. Try again.");
                    }}
                >
                    <Field id="name" label="Name" value={name} onInput={setName} autocomplete="name" required />
                    <Button small type="submit" disabled={busy || !name.trim() || name.trim() === user.name}>
                        Save name
                    </Button>
                </form>

                <section class="section">
                    <h2>Ways to sign in</h2>
                    <div class="row">
                        <div>
                            <b>Email code</b>
                            <p class="muted">Always on</p>
                        </div>
                    </div>
                    {PROVIDERS.map(({ id, name: label }) => (
                        <div class="row" key={id}>
                            <div>
                                <b>{label}</b>
                                <p class="muted">{linked.includes(id) ? "Connected" : "Not connected"}</p>
                            </div>
                            {linked.includes(id) ? (
                                <Button
                                    small
                                    variant="quiet"
                                    disabled={busy}
                                    onClick={() =>
                                        run(
                                            auth.unlinkAccount({ providerId: id }),
                                            `Couldn't remove ${label}. Try again.`,
                                        )
                                    }
                                >
                                    Remove
                                </Button>
                            ) : (
                                <Button
                                    small
                                    disabled={busy}
                                    onClick={async () => {
                                        setBusy(true);
                                        setActionError("");
                                        const { error: failed } = await auth.linkSocial({
                                            provider: id,
                                            callbackURL: location.href,
                                        });
                                        if (failed) {
                                            setActionError(
                                                failed.status === 429
                                                    ? TOO_MANY
                                                    : `Couldn't connect ${label}. Try again.`,
                                            );
                                            setBusy(false);
                                        }
                                    }}
                                >
                                    Connect
                                </Button>
                            )}
                        </div>
                    ))}
                </section>

                <section class="section">
                    <h2>Devices</h2>
                    {sessions.map((session) => (
                        <div class="row" key={session.id}>
                            <div>
                                <b>{deviceLabel(session.userAgent ?? "")}</b>
                                <p class="muted">
                                    {session.id === sessionId ? "This device · " : ""}
                                    {activeAgo(session.updatedAt)}
                                </p>
                            </div>
                            <Button
                                small
                                variant="quiet"
                                disabled={busy}
                                onClick={() =>
                                    session.id === sessionId
                                        ? signOutHere()
                                        : run(
                                              auth.revokeSession({ token: session.token }),
                                              "Couldn't sign out that device. Try again.",
                                          )
                                }
                            >
                                Sign out
                            </Button>
                        </div>
                    ))}
                </section>

                <section class="section">
                    <h2>Connected apps</h2>
                    {connected.length === 0 && <p class="muted">No apps are connected.</p>}
                    {connected.map((app) => (
                        <div class="row" key={app.key}>
                            <b>{app.name}</b>
                            <Button
                                small
                                variant="quiet"
                                disabled={busy}
                                onClick={() => disconnectApp(app.key, app.consentIds)}
                            >
                                Disconnect
                            </Button>
                        </div>
                    ))}
                </section>

                <section class="section">
                    <h2>Delete account</h2>
                    {phase === "idle" && (
                        <>
                            <p class="muted">Each app erases your data, then Mistwood forgets you.</p>
                            <Button variant="danger" onClick={() => setPhase("confirm")}>
                                Delete account
                            </Button>
                        </>
                    )}
                    {phase !== "idle" && (
                        <div class="stack">
                            <p class="soft">
                                {connectedNames.length > 0 ? `${connectedNames.join(", ")} will erase your data. ` : ""}
                                Each app erases your data, then Mistwood forgets you. This can't be undone.
                            </p>
                            {phase === "confirm" && (
                                <>
                                    <Button variant="danger" disabled={busy} onClick={sendCode}>
                                        Send me a code
                                    </Button>
                                    {error && (
                                        <p class="error" role="alert">
                                            {error}
                                        </p>
                                    )}
                                </>
                            )}
                            {phase === "sent" && (
                                <form class="stack" onSubmit={deleteAccount}>
                                    <Field
                                        id="delete-code"
                                        label={`Enter the code we sent to ${user.email}`}
                                        value={code}
                                        onInput={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
                                        autocomplete="one-time-code"
                                        inputmode="numeric"
                                        maxLength={6}
                                        required
                                        error={error}
                                    />
                                    <Button variant="danger" type="submit" disabled={busy || code.length < 6}>
                                        Delete account
                                    </Button>
                                </form>
                            )}
                            <Button
                                variant="quiet"
                                onClick={() => {
                                    setPhase("idle");
                                    setCode("");
                                    setError("");
                                }}
                            >
                                Cancel
                            </Button>
                        </div>
                    )}
                </section>

                <p class="muted">That's everything Mistwood keeps about you.</p>
                <div class="foot">
                    <a href="/terms">Terms</a>
                    <a href="/privacy">Privacy</a>
                </div>
            </div>
        </main>
    );
}
