import { useState } from "preact/hooks";
import { connectedApps } from "../apps";
import { TOO_MANY, auth, notifyRevoke, type Consent, type DeviceSession, type SessionUser } from "../auth";
import { deviceKind, deviceLabel } from "../device";
import { AppChip } from "../ui/AppChip";
import { Button } from "../ui/primitives/Button";
import { CodeField } from "../ui/CodeField";
import { Icon, Mark, type IconName } from "../ui/Icon";

export interface AccountData {
    user: SessionUser;
    sessionId: string;
    linked: string[];
    sessions: DeviceSession[];
    consents: Consent[];
    partial?: boolean;
}

const PROVIDERS: { id: "google" | "github"; name: string; icon: IconName }[] = [
    { id: "google", name: "Google", icon: "google" },
    { id: "github", name: "GitHub", icon: "github" },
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

type Phase = "idle" | "confirm" | "sent" | "failed" | "gone";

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

    const cancelDelete = () => {
        setPhase("idle");
        setCode("");
        setError("");
    };

    const sendCode = async () => {
        setBusy(true);
        setError("");
        const { error: failed } = await auth.emailOtp.sendVerificationOtp({ email: user.email, type: "sign-in" });
        setBusy(false);
        if (failed) return setError(failed.status === 429 ? TOO_MANY : "Couldn't send a code. Try again in a minute.");
        setPhase("sent");
    };

    const runDelete = async () => {
        setBusy(true);
        setError("");
        const response = await fetch("/api/account/delete", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ otp: code }),
        }).catch(() => undefined);
        setBusy(false);
        if (response?.status === 204) return setPhase("gone");
        if (response?.status === 429) {
            setError(TOO_MANY);
            return;
        }
        if (response?.status === 403) {
            setPhase("sent");
            setError("That code isn't right or has expired. Check it or ask for a new one.");
            return;
        }
        if (response?.status === 502) {
            const { failed = [] } = (await response.json().catch(() => ({}))) as { failed?: string[] };
            setError(
                failed.length > 0
                    ? `${failed.join(", ")} didn't finish erasing. Nothing was deleted from Mistwood. Try again in a minute.`
                    : "Mistwood couldn't finish deleting your account. Try again in a minute.",
            );
            setPhase("failed");
            return;
        }
        setError("Deleting isn't available right now. Try again in a minute.");
        setPhase("failed");
    };

    const deleteAccount = async (event: SubmitEvent) => {
        event.preventDefault();
        await runDelete();
    };

    const connected = connectedApps(consents);
    const connectedNames = connected.map((app) => app.name);

    if (phase === "gone") {
        return (
            <main class="page">
                <div class="door">
                    <div class="stack center">
                        <Mark />
                        <h1>Your Mistwood account is deleted</h1>
                        <p class="soft">Every app erased your data first, then Mistwood forgot you. Take care.</p>
                    </div>
                    <i class="door-frost" aria-hidden="true" />
                </div>
            </main>
        );
    }

    if (phase !== "idle") {
        return (
            <main class="page">
                <div class="door">
                    <div class="stack center">
                        <Mark />
                        <h1>Delete your Mistwood account</h1>
                        <p class="soft">
                            {connectedNames.length > 0 ? `${connectedNames.join(", ")} will erase your data. ` : ""}
                            Each app erases your data, then Mistwood forgets you. This can't be undone.
                        </p>
                    </div>

                    {phase === "confirm" && (
                        <>
                            {error && (
                                <div class="notice" role="alert">
                                    <Icon name="alert" />
                                    <span>{error}</span>
                                </div>
                            )}
                            <Button variant="lit danger" wide disabled={busy} onClick={sendCode}>
                                Send me a code
                            </Button>
                        </>
                    )}

                    {phase === "sent" && (
                        <form class="danger-zone" onSubmit={deleteAccount}>
                            <CodeField
                                id="delete-code"
                                label={`Enter the code we sent to ${user.email}`}
                                value={code}
                                onInput={setCode}
                                autofocus
                                error={error}
                            />
                            <Button variant="lit danger" type="submit" wide disabled={busy || code.length < 6}>
                                Delete account
                            </Button>
                        </form>
                    )}

                    {phase === "failed" && (
                        <>
                            {error && (
                                <div class="notice" role="alert">
                                    <Icon name="alert" />
                                    <span>{error}</span>
                                </div>
                            )}
                            <Button variant="lit danger" wide disabled={busy} onClick={runDelete}>
                                Try again
                            </Button>
                        </>
                    )}

                    <Button icon="back" wide disabled={busy} onClick={cancelDelete}>
                        Keep my account
                    </Button>
                    <i class="door-frost" aria-hidden="true" />
                </div>
            </main>
        );
    }

    return (
        <main class="page">
            <div class="door account">
                <div class="head">
                    {user.image && failedImage !== user.image ? (
                        <img
                            class="avatar"
                            src={user.image}
                            alt=""
                            width="64"
                            height="64"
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
                    <div class="notice" role="alert">
                        <Icon name="alert" />
                        <span>{actionError || "Some account details couldn't load. Reload to try again."}</span>
                    </div>
                )}

                <form
                    class="field"
                    onSubmit={(event) => {
                        event.preventDefault();
                        run(auth.updateUser({ name: name.trim() }), "Couldn't save your name. Try again.");
                    }}
                >
                    <label for="name">Name</label>
                    <div class="row">
                        <input
                            id="name"
                            type="text"
                            class="input"
                            style={{ flex: 1 }}
                            value={name}
                            onInput={(event) => setName(event.currentTarget.value)}
                            autocomplete="name"
                            required
                        />
                        <Button small type="submit" disabled={busy || !name.trim() || name.trim() === user.name}>
                            Save name
                        </Button>
                    </div>
                </form>

                <section class="section">
                    <h2>Ways to sign in</h2>
                    <div class="item">
                        <span class="lead">
                            <Icon name="mail" />
                        </span>
                        <div class="grow">
                            <b>Email code</b>
                            <p class="muted">Always on</p>
                        </div>
                    </div>
                    {PROVIDERS.map(({ id, name: label, icon }) => (
                        <div class="item" key={id}>
                            <span class="lead">
                                <Icon name={icon} />
                            </span>
                            <div class="grow">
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
                        <div class="item" key={session.id}>
                            <span class="lead">
                                <Icon name={deviceKind(session.userAgent ?? "")} />
                            </span>
                            <div class="grow">
                                <b>{deviceLabel(session.userAgent ?? "")}</b>
                                <p class="muted">
                                    {session.id === sessionId ? (
                                        <span class="here">This device</span>
                                    ) : (
                                        activeAgo(session.updatedAt)
                                    )}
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
                        <div class="item" key={app.key}>
                            <AppChip app={app} />
                            <div class="grow">
                                <b>{app.name}</b>
                            </div>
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
                    <div class="item">
                        <div class="grow">
                            <p class="muted">Each app erases your data, then Mistwood forgets you.</p>
                        </div>
                        <Button small variant="danger" onClick={() => setPhase("confirm")}>
                            Delete account
                        </Button>
                    </div>
                </section>

                <p class="muted">That's everything Mistwood keeps about you.</p>
                <div class="foot">
                    <a href="/terms">Terms</a>
                    <a href="/privacy">Privacy</a>
                </div>
                <i class="door-frost" aria-hidden="true" />
            </div>
        </main>
    );
}
