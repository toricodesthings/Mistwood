// The account as pages behind a full-height side bar, built from the real components, fixture data and the real Terms and
// Privacy pages. Identical in every account option; options differ only in option.css.
import { render, type ComponentChildren } from "preact";
import { APPS, connectedApps } from "/src/apps";
import { deviceKind, deviceLabel } from "/src/device";
import { AppChip } from "/src/ui/AppChip";
import { Icon, MarkSvg, type IconName } from "/src/ui/Icon";
import { Button } from "/src/ui/primitives/Button";
import type { AccountData } from "/src/views/Account";
import { frame, type Option } from "/developer-docs/design/wireframes/app-kit/mount";

type View = "profile" | "ways" | "devices" | "apps" | "help" | "terms" | "privacy" | "browse" | "delete";
type Legal = { lede: string; sections: { title: string; html: string }[] };

const VIEWS: { id: View; icon: IconName; label: string; short?: string; lede?: string }[] = [
    { id: "profile", icon: "user", label: "Profile", lede: "How you appear in every app in the wood." },
    { id: "ways", icon: "idcard", label: "Ways to sign in", short: "Sign-in", lede: "No passwords. Any of these opens your account." },
    { id: "devices", icon: "monitor", label: "Devices", lede: "Where your Mistwood account is signed in." },
    { id: "apps", icon: "apps", label: "Connected apps", short: "Apps", lede: "Apps you let in. Each keeps its own data." },
    { id: "help", icon: "help", label: "Help", lede: "Short answers to what people ask most." },
    { id: "terms", icon: "terms", label: "Terms" },
    { id: "privacy", icon: "privacy", label: "Privacy" },
    { id: "browse", icon: "compass", label: "Browse", short: "More", lede: "Help, the fine print, and leaving." },
    { id: "delete", icon: "alert", label: "Delete account", lede: "This can't be undone." },
];

const query = new URLSearchParams(location.search);
const view: View = VIEWS.some((v) => v.id === query.get("view")) ? (query.get("view") as View) : "profile";
const href = (id: View) => {
    const next = new URLSearchParams(location.search);
    next.set("view", id);
    return `?${next}`;
};

function Side() {
    const about = ["help", "terms", "privacy", "delete"];
    const link = (id: View) => {
        const { icon, label, short } = VIEWS.find((v) => v.id === id)!;
        const current = id === view || (id === "browse" && about.includes(view));
        return (
            <a key={id} href={href(id)} class={`rail-link${id === "browse" ? " phone-only" : ""}`} aria-current={current ? "page" : undefined}>
                <Icon name={icon} />
                <span class="long">{label}</span>
                <span class="short" aria-hidden="true">{short ?? label}</span>
            </a>
        );
    };
    return (
        <aside class="side">
            <a class="side-head" href={href("profile")}>
                <MarkSvg />
                <span>Mistwood</span>
            </a>
            <nav class="side-nav" aria-label="Your account">
                <div class="side-group" role="group" aria-labelledby="nav-account">
                    <p class="side-label" id="nav-account">Account</p>
                    {(["profile", "ways", "devices", "apps", "browse"] as const).map(link)}
                </div>
                <div class="side-group" role="group" aria-labelledby="nav-about">
                    <p class="side-label" id="nav-about">About Mistwood</p>
                    {(["help", "terms", "privacy"] as const).map(link)}
                </div>
            </nav>
            <div class="side-foot">{link("delete")}</div>
        </aside>
    );
}

const Section = ({ title, note, children }: { title: string; note?: ComponentChildren; children?: ComponentChildren }) => (
    <section class="group">
        <h2 class="group-title">{title}</h2>
        {note && <p class="group-note">{note}</p>}
        {children && <div class="rows">{children}</div>}
    </section>
);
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

function Body({ data, legal }: { data: AccountData; legal: Legal | null }) {
    const { user, sessionId, linked, sessions, consents } = data;
    const apps = connectedApps(consents);
    const here = sessions.filter((s) => s.id === sessionId);
    const others = sessions.filter((s) => s.id !== sessionId);
    const device = (s: (typeof sessions)[number]) => (
        <Row key={s.id} lead={lead(deviceKind(s.userAgent ?? ""))} title={deviceLabel(s.userAgent ?? "")} sub={s.id === sessionId ? "Active now" : "Active 2 days ago"}>
            <Button small variant="quiet">Sign out</Button>
        </Row>
    );
    switch (view) {
        case "ways":
            return (
                <>
                    <Section title="Always on">
                        <Row lead={lead("mail")} title="Email code" sub={`Sent to ${user.email}`} />
                    </Section>
                    <Section title="Linked accounts" note="Sign in with one tap instead of waiting for a code.">
                        {(["google", "github"] as const).map((id) => {
                            const on = linked.includes(id);
                            return (
                                <Row key={id} lead={lead(id)} title={id === "google" ? "Google" : "GitHub"} sub={on ? "Connected" : "Not connected"}>
                                    <Button small variant={on ? "quiet" : undefined}>{on ? "Remove" : "Connect"}</Button>
                                </Row>
                            );
                        })}
                    </Section>
                </>
            );
        case "devices":
            return (
                <>
                    <Section title="This device">{here.map(device)}</Section>
                    <Section title="Other devices" note="Sign out any you don't recognise. It needs a new sign-in to come back.">
                        {others.map(device)}
                    </Section>
                </>
            );
        case "apps":
            return (
                <>
                    <Section title="Connected">
                        {apps.map((app) => (
                            <Row key={app.key} lead={<span class="lead"><AppChip app={app} /></span>} title={app.name} sub="Sees your name, email and picture">
                                <Button small variant="quiet">Disconnect</Button>
                            </Row>
                        ))}
                    </Section>
                </>
            );
        case "delete":
            return (
                <>
                    <Section
                        title="What happens"
                        note={`${apps.map((a) => a.name).join(", ")} erases your data first, then Mistwood forgets you. If anything doesn't finish, you'll see what and can try again.`}
                    />
                    <Section title="Prove it's you" note={`We'll send a code to ${user.email}.`}>
                        <Button variant="lit" wide>Send me a code</Button>
                    </Section>
                </>
            );
        case "help":
            return (
                <>
                    <Section title="Signing in" note="There are no passwords. Use Google, GitHub or a code sent to your email: each opens the same account." />
                    <Section title="What apps can see" note="Only your name, email and picture. Disconnect any app from Connected apps." />
                    <Section title="A device you don't recognise" note="Sign it out from Devices. It needs a new sign-in to come back." />
                    <Section title="Still stuck" note={<>Write to <a href="mailto:hello@mistwood.link">hello@mistwood.link</a>.</>} />
                </>
            );
        case "browse":
            return (
                <div class="rows">
                    {(["help", "terms", "privacy", "delete"] as const).map((id) => {
                        const v = VIEWS.find((x) => x.id === id)!;
                        return (
                            <a key={id} class={`item${id === "delete" ? " danger" : ""}`} href={href(id)}>
                                {lead(v.icon)}
                                <div class="grow">
                                    <b>{v.label}</b>
                                </div>
                                <span class="chev"><Icon name="chevron" /></span>
                            </a>
                        );
                    })}
                </div>
            );
        case "terms":
        case "privacy":
            return (
                <>
                    {legal!.sections.map((s) => (
                        <section key={s.title} class="group">
                            <h2 class="group-title">{s.title}</h2>
                            <div class="group-note prose" dangerouslySetInnerHTML={{ __html: s.html }} />
                        </section>
                    ))}
                </>
            );
    }
    return (
        <>
            <Section title="Signed in as">
                <div class="item">
                    <div class="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</div>
                    <div class="grow">
                        <b>{user.name}</b>
                        <p class="muted wrap">{user.email}</p>
                    </div>
                    <Button small variant="quiet">Sign out</Button>
                </div>
            </Section>
            <Section title="Name">
                <form class="row" onSubmit={(e) => e.preventDefault()}>
                    <input class="input" style={{ flex: 1 }} value={user.name} autocomplete="name" aria-label="Name" />
                    <Button type="submit" disabled>Save</Button>
                </form>
            </Section>
            <Section title="What Mistwood keeps" note="Your name, email and picture, how you sign in, your devices and the apps you let in. Nothing else." />
        </>
    );
}

function Shell({ data, legal }: { data: AccountData; legal: Legal | null }) {
    const meta = VIEWS.find((v) => v.id === view)!;
    return (
        <div class="shell">
            <Side />
            <main class="stage">
                <article class="door account" data-view={view}>
                    <div class="card-body">
                        <header class="page-head">
                            <h1>{meta.label}</h1>
                            <p class="soft">{legal?.lede ?? meta.lede}</p>
                        </header>
                        <Body data={data} legal={legal} />
                    </div>
                    <i class="door-frost" aria-hidden="true" />
                </article>
            </main>
        </div>
    );
}

// Terms and Privacy come from the real pages, so the card always shows what ships.
async function loadLegal(name: "terms" | "privacy"): Promise<Legal> {
    const doc = new DOMParser().parseFromString(await (await fetch(`/${name}.html`)).text(), "text/html");
    const article = doc.querySelector("article")!;
    const tidy = (t: string) => t.replace(/\s+/g, " ").trim();
    const local = (html: string) => html.replaceAll('href="/terms"', `href="${href("terms")}"`).replaceAll('href="/privacy"', `href="${href("privacy")}"`);
    return {
        lede: tidy(article.querySelector(":scope > .soft")!.textContent!),
        sections: [...article.querySelectorAll("section")].map((s) => ({
            title: tidy(s.querySelector("h2")!.textContent!),
            html: local([...s.children].filter((c) => c.tagName !== "H2").map((c) => c.outerHTML).join("")),
        })),
    };
}

// The fixtures read client_id at import, so the query is set before the account loads (as mount() does).
export async function boot(option: Option) {
    const next = new URLSearchParams(location.search);
    next.set("client_id", APPS.find((a) => a.id === "cadence")!.clientIds[0]);
    history.replaceState(null, "", `?${next}`);
    const root = frame(option, view);
    const { loadAccount } = await import("/src/views/Account");
    const [data, legal] = await Promise.all([loadAccount(), view === "terms" || view === "privacy" ? loadLegal(view) : null]);
    if (!next.has("noui")) render(<Shell data={data!} legal={legal} />, root);
    return root;
}
