// The account split into pages, built from the real components and fixture data. Identical in every account option.
import { render, type ComponentChildren } from "preact";
import { APPS, connectedApps } from "/src/apps";
import { deviceKind, deviceLabel } from "/src/device";
import { AppChip } from "/src/ui/AppChip";
import { Icon, type IconName } from "/src/ui/Icon";
import { IconRail } from "/src/ui/IconRail";
import { Button } from "/src/ui/primitives/Button";
import type { AccountData } from "/src/views/Account";
import { frame, type Option } from "/developer-docs/design/wireframes/app-kit/mount";

export type View = "profile" | "ways" | "devices" | "apps" | "delete";

const VIEWS: { id: View; icon: IconName; label: string; lede: string }[] = [
    { id: "profile", icon: "user", label: "Profile", lede: "How you appear in every app in the wood." },
    { id: "ways", icon: "idcard", label: "Ways to sign in", lede: "No passwords. Any of these opens your account." },
    { id: "devices", icon: "monitor", label: "Devices", lede: "Where your Mistwood account is signed in." },
    { id: "apps", icon: "apps", label: "Connected apps", lede: "Apps you let in. Each keeps its own data." },
    { id: "delete", icon: "alert", label: "Delete account", lede: "This can't be undone." },
];

const query = new URLSearchParams(location.search);
export const view: View = VIEWS.some((v) => v.id === query.get("view")) ? (query.get("view") as View) : "profile";

export function Rail() {
    const items = VIEWS.map(({ id, icon, label }) => {
        const next = new URLSearchParams(location.search);
        next.set("view", id);
        return { href: `?${next}`, icon, label, active: id === view };
    });
    return <IconRail items={items} label="Your account" />;
}

const Row = ({ lead, title, sub, children }: { lead: ComponentChildren; title: string; sub?: ComponentChildren; children?: ComponentChildren }) => (
    <div class="item">
        {lead}
        <div class="grow">
            <b>{title}</b>
            {sub && <p class="muted">{sub}</p>}
        </div>
        {children}
    </div>
);
const lead = (name: IconName) => (
    <span class="lead">
        <Icon name={name} />
    </span>
);

export function Page({ data }: { data: AccountData }) {
    const { user, sessionId, linked, sessions, consents } = data;
    const meta = VIEWS.find((v) => v.id === view)!;
    const apps = connectedApps(consents);
    const head = (
        <header class="page-head">
            <h1>{meta.label}</h1>
            <p class="soft">{meta.lede}</p>
        </header>
    );
    if (view === "ways")
        return (
            <>
                {head}
                <section class="section">
                    <Row lead={lead("mail")} title="Email code" sub="Always on" />
                    {(["google", "github"] as const).map((id) => {
                        const name = id === "google" ? "Google" : "GitHub";
                        const on = linked.includes(id);
                        return (
                            <Row key={id} lead={lead(id)} title={name} sub={on ? "Connected" : "Not connected"}>
                                <Button small variant={on ? "quiet" : undefined}>{on ? "Remove" : "Connect"}</Button>
                            </Row>
                        );
                    })}
                </section>
            </>
        );
    if (view === "devices")
        return (
            <>
                {head}
                <section class="section">
                    {sessions.map((s) => (
                        <Row
                            key={s.id}
                            lead={lead(deviceKind(s.userAgent ?? ""))}
                            title={deviceLabel(s.userAgent ?? "")}
                            sub={s.id === sessionId ? <span class="here">This device</span> : "Active 2 days ago"}
                        >
                            <Button small variant="quiet">Sign out</Button>
                        </Row>
                    ))}
                </section>
            </>
        );
    if (view === "apps")
        return (
            <>
                {head}
                <section class="section">
                    {apps.map((app) => (
                        <Row key={app.key} lead={<AppChip app={app} />} title={app.name} sub="Sees your name, email and picture">
                            <Button small variant="quiet">Disconnect</Button>
                        </Row>
                    ))}
                </section>
            </>
        );
    if (view === "delete")
        return (
            <>
                {head}
                <div class="danger-zone">
                    <p class="soft">
                        {apps.map((a) => a.name).join(", ")} erases your data first, then Mistwood forgets you.
                    </p>
                    <p class="muted">We'll send a code to {user.email} to make sure it's you.</p>
                    <Button variant="lit danger" wide>Send me a code</Button>
                </div>
            </>
        );
    return (
        <>
            {head}
            <div class="head">
                <div class="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</div>
                <div class="stack head-meta">
                    <b class="who">{user.name}</b>
                    <p class="muted wrap">{user.email}</p>
                </div>
                <Button small variant="quiet">Sign out</Button>
            </div>
            <form class="field" onSubmit={(e) => e.preventDefault()}>
                <label for="name">Name</label>
                <div class="row">
                    <input id="name" class="input" style={{ flex: 1 }} value={user.name} autocomplete="name" />
                    <Button small type="submit" disabled>Save name</Button>
                </div>
            </form>
            <p class="muted fine">
                Mistwood keeps only your name, email and picture, how you sign in, your devices and the apps you let in.
            </p>
            <div class="foot">
                <a href="/terms">Terms</a>
                <a href="/privacy">Privacy</a>
            </div>
        </>
    );
}

// The fixtures read client_id at import, so the query is set before the account loads (as mount() does).
export async function boot(option: Option, Layout: (p: { data: AccountData }) => preact.JSX.Element, open = false) {
    const next = new URLSearchParams(location.search);
    next.set("client_id", APPS.find((a) => a.id === "cadence")!.clientIds[0]);
    history.replaceState(null, "", `?${next}`);
    const root = frame(option, view);
    const { loadAccount } = await import("/src/views/Account");
    const data = (await loadAccount())!;
    if (!next.has("noui")) render(<Layout data={data} />, root);
    if (open) document.querySelector<HTMLButtonElement>(".rail-toggle")?.click();
    return root;
}
