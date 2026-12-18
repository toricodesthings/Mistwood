import { render, type ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { LocationProvider, Router, useLocation } from "preact-iso";
import { appRows, connectedApps } from "../apps";
import changelog from "../../CHANGELOG.md?raw";
import { parseChangelog, type Release } from "../changelog";
import {
    TOO_MANY,
    auth,
    notifyRevoke,
    rateLimitMessage,
    signOutEverywhere,
    type Consent,
    type DeviceSession,
    type SessionUser,
} from "../auth";
import { deviceKind, deviceLabel } from "../device";
import { transition, vtName } from "../transition";
import { AppChip } from "../ui/AppChip";
import { AvatarEditor } from "../ui/AvatarEditor";
import { CodeField } from "../ui/CodeField";
import { Icon, Mark, MarkSvg, type IconName } from "../ui/Icon";
import { Notice } from "../ui/Notice";
import { Button } from "../ui/primitives/Button";
import { Input } from "../ui/primitives/Input";
import { arrive } from "../walk";

export interface AccountData {
    user: SessionUser;
    sessionId: string;
    linked: string[];
    sessions: DeviceSession[];
    consents: Consent[];
    partial?: boolean;
}

export type View =
    | "profile"
    | "ways"
    | "devices"
    | "apps"
    | "about"
    | "help"
    | "terms"
    | "privacy"
    | "browse"
    | "delete";

interface ViewMeta {
    id: View;
    path: string;
    icon: IconName;
    label: string;
    short?: string;
    lede?: string;
}

export const VIEWS: ViewMeta[] = [
    { id: "profile", path: "/", icon: "user", label: "Profile", lede: "How you appear in every app in the wood." },
    {
        id: "ways",
        path: "/ways",
        icon: "idcard",
        label: "Ways to sign in",
        short: "Sign-in",
        lede: "No passwords. Any of these opens your account.",
    },
    {
        id: "devices",
        path: "/devices",
        icon: "monitor",
        label: "Devices",
        lede: "Where your Mistwood account is signed in.",
    },
    {
        id: "apps",
        path: "/apps",
        icon: "apps",
        label: "Connected apps",
        short: "Apps",
        lede: "Apps you let in. Each keeps its own data.",
    },
    { id: "about", path: "/about", icon: "info", label: "About" },
    { id: "help", path: "/help", icon: "help", label: "Help", lede: "Short answers to what people ask most." },
    { id: "terms", path: "/about/terms", icon: "terms", label: "Terms" },
    { id: "privacy", path: "/about/privacy", icon: "privacy", label: "Privacy" },
    {
        id: "browse",
        path: "/more",
        icon: "compass",
        label: "Browse",
        short: "More",
        lede: "About, help, the fine print, and leaving.",
    },
    { id: "delete", path: "/delete", icon: "alert", label: "Delete account", lede: "This can't be undone." },
];

const viewById = (id: View) => VIEWS.find((v) => v.id === id)!;
const PROVIDERS: { id: "google" | "github"; name: string; icon: IconName }[] = [
    { id: "google", name: "Google", icon: "google" },
    { id: "github", name: "GitHub", icon: "github" },
];
const ABOUT_VIEWS: View[] = ["about", "help", "terms", "privacy"];
const ABOUT_NOTES = [
    [
        "One door for the family",
        "Mistwood is the shared sign-in for a small family of free apps. Each app keeps its own data; Mistwood only opens the door.",
    ],
    [
        "Who you are, nothing else",
        "Your name, email and picture, how you sign in, your devices and which apps you've allowed. What you do inside an app stays in that app.",
    ],
    ["Free, and kept quiet", "No ads, no paid plans, and emails only for your sign-in code."],
] as const;

type LegalName = "terms" | "privacy";
type Legal = { lede: string; updated: string; sections: { title: string; html: string }[] };
const legalCache = new Map<LegalName, Legal>();
const legalPending = new Map<LegalName, Promise<Legal | null>>();

function loadLegal(name: LegalName): Promise<Legal | null> {
    const cached = legalCache.get(name);
    if (cached) return Promise.resolve(cached);
    const inflight = legalPending.get(name);
    if (inflight) return inflight;
    const tidy = (t: string) => t.replace(/\s+/g, " ").trim();
    const req = fetch(`/${name}.html`)
        .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
        .then((text) => {
            const article = new DOMParser().parseFromString(text, "text/html").querySelector("article")!;
            const legal: Legal = {
                lede: tidy(article.querySelector(":scope > .soft")!.textContent!),
                updated: tidy(article.querySelector("time")!.textContent!),
                sections: [...article.querySelectorAll("section")].map((s) => ({
                    title: tidy(s.querySelector("h2")!.textContent!),
                    html: [...s.children]
                        .filter((c) => c.tagName !== "H2")
                        .map((c) => c.outerHTML)
                        .join("")
                        .replaceAll('href="/terms"', 'href="/about/terms"')
                        .replaceAll('href="/privacy"', 'href="/about/privacy"'),
                })),
            };
            legalCache.set(name, legal);
            return legal;
        })
        .catch(() => null)
        .finally(() => legalPending.delete(name));
    legalPending.set(name, req);
    return req;
}

// All four reads start together; nothing waits on another.
export function openAccount(root: HTMLElement, play: boolean) {
    document.title = "Your account · Mistwood";
    arrive(play);
    loadAccount().then((initial) =>
        initial
            ? render(
                  <LocationProvider>
                      <Account initial={initial} />
                  </LocationProvider>,
                  root,
              )
            : location.replace("/sign-in"),
    );
}

async function loadAccount(): Promise<AccountData | undefined> {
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
        linked: (accounts.data ?? []).map((a) => a.providerId),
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

export function onNavClick(href: string, onNavigate: (href: string) => void) {
    return (event: MouseEvent) => {
        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        )
            return;
        event.preventDefault();
        // preact-iso's window click listener ignores defaultPrevented and would route before the page leaves.
        event.stopPropagation();
        onNavigate(href);
    };
}

const lead = (name: IconName) => (
    <span class="lead">
        <Icon name={name} />
    </span>
);

const Section = ({
    title,
    note,
    children,
}: {
    title: string;
    note?: ComponentChildren;
    children?: ComponentChildren;
}) => (
    <section class="group">
        <h2 class="group-title">{title}</h2>
        {note && <p class="group-note">{note}</p>}
        {children && <div class="rows">{children}</div>}
    </section>
);

const Row = ({
    lead: icon,
    title,
    sub,
    vt,
    children,
}: {
    lead: ComponentChildren;
    title: string;
    sub?: ComponentChildren;
    vt?: string;
    children?: ComponentChildren;
}) => (
    <div class="item" style={vt ? ({ "--vt": vt } as Record<string, string>) : undefined}>
        {icon}
        <div class="grow">
            <b>{title}</b>
            {sub && <p class="muted">{sub}</p>}
        </div>
        {children}
    </div>
);

const NavRow = ({
    href,
    icon,
    label,
    danger,
    onNavigate,
}: {
    href: string;
    icon: IconName;
    label: string;
    danger?: boolean;
    onNavigate: (href: string) => void;
}) => (
    <a class={`item${danger ? " danger" : ""}`} href={href} onClick={onNavClick(href, onNavigate)}>
        {lead(icon)}
        <div class="grow">
            <b>{label}</b>
        </div>
        <span class="chev">
            <Icon name="chevron" />
        </span>
    </a>
);

const DocPart = ({
    n,
    title,
    html,
    children,
}: {
    n: number;
    title: string;
    html?: string;
    children?: ComponentChildren;
}) => (
    <section class="doc-part">
        <h2>
            <span class="doc-num" aria-hidden="true">
                {String(n).padStart(2, "0")}
            </span>
            {title}
        </h2>
        <div class="doc-body" dangerouslySetInnerHTML={html ? { __html: html } : undefined}>
            {html ? undefined : children}
        </div>
    </section>
);

function Side({
    onNavigate,
    pending,
    signOut,
    busy,
}: {
    onNavigate: (href: string) => void;
    pending: string | null;
    signOut: () => void;
    busy: boolean;
}) {
    const path = pending ?? useLocation().path;
    const view = VIEWS.find((v) => v.path === path)?.id ?? "profile";
    const link = (id: View) => {
        const { path: href, icon, label, short } = viewById(id);
        const current =
            id === view || (id === "profile" && view === "delete") || (id === "browse" && ABOUT_VIEWS.includes(view));
        return (
            <a
                key={id}
                href={href}
                class={`rail-link${id === "browse" ? " phone-only" : ""}`}
                aria-current={current ? "page" : undefined}
                onClick={onNavClick(href, onNavigate)}
            >
                <Icon name={icon} />
                <span class="long">{label}</span>
                <span class="short" aria-hidden="true">
                    {short ?? label}
                </span>
            </a>
        );
    };
    return (
        <aside class="side">
            <a class="side-head" href="/" onClick={onNavClick("/", onNavigate)}>
                <MarkSvg />
                <span>Mistwood</span>
            </a>
            <nav class="side-nav" aria-label="Your account">
                <div class="side-group" role="group" aria-labelledby="nav-account">
                    <p class="side-label" id="nav-account">
                        Account
                    </p>
                    {(["profile", "ways", "devices", "apps", "browse"] as const).map(link)}
                </div>
                <div class="side-group" role="group" aria-labelledby="nav-about">
                    <p class="side-label" id="nav-about">
                        About Mistwood
                    </p>
                    {ABOUT_VIEWS.map(link)}
                </div>
            </nav>
            <div class="side-foot">
                <Button unstyled class="rail-link" disabled={busy} onClick={signOut}>
                    <Icon name="signout" />
                    <span class="long">Sign out</span>
                </Button>
            </div>
        </aside>
    );
}

type RouteProps = { path?: string; default?: boolean };
type DeleteFlow = ReturnType<typeof useDeleteFlow>;

function ProfileView({
    user,
    name,
    setName,
    busy,
    saveName,
    saveImage,
    onNavigate,
}: RouteProps & {
    user: SessionUser;
    name: string;
    setName: (v: string) => void;
    busy: boolean;
    saveName: (event: SubmitEvent) => void;
    saveImage: (webp: Blob) => void;
    onNavigate: (href: string) => void;
}) {
    const [failedImage, setFailedImage] = useState<string | null>(null);
    return (
        <>
            <Section title="Signed in as">
                <div class="item">
                    <AvatarEditor busy={busy} onApply={saveImage}>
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
                    </AvatarEditor>
                    <div class="grow">
                        <b>{user.name}</b>
                        <p class="muted wrap">{user.email}</p>
                    </div>
                </div>
            </Section>
            <Section title="Name">
                <form class="row" onSubmit={saveName}>
                    <Input
                        style={{ flex: 1 }}
                        value={name}
                        onInput={(event) => setName(event.currentTarget.value)}
                        autocomplete="name"
                        aria-label="Name"
                        required
                    />
                    <Button type="submit" disabled={busy || !name.trim() || name.trim() === user.name}>
                        Save
                    </Button>
                </form>
            </Section>
            <Section title="Leave Mistwood" note="Every app erases your data first, then Mistwood forgets you.">
                <NavRow href="/delete" icon="alert" label="Delete account" danger onNavigate={onNavigate} />
            </Section>
        </>
    );
}

function WaysView({
    email,
    linked,
    busy,
    onRemove,
    onConnect,
}: RouteProps & {
    email: string;
    linked: string[];
    busy: boolean;
    onRemove: (id: "google" | "github", label: string) => void;
    onConnect: (id: "google" | "github", label: string) => void;
}) {
    return (
        <>
            <Section title="Always on">
                <Row
                    lead={lead("mail")}
                    title="Email code"
                    sub={
                        <>
                            Sent to <span class="hl">{email}</span>
                        </>
                    }
                />
            </Section>
            <Section title="Linked accounts" note="Sign in with one tap instead of waiting for a code.">
                {PROVIDERS.map(({ id, name: label, icon }) => {
                    const on = linked.includes(id);
                    return (
                        <Row
                            key={id}
                            lead={lead(icon)}
                            title={label}
                            sub={on ? <span class="ok">Connected</span> : "Not connected"}
                        >
                            <Button
                                variant={on ? "quiet" : undefined}
                                disabled={busy}
                                onClick={() => (on ? onRemove : onConnect)(id, label)}
                            >
                                {on ? "Remove" : "Connect"}
                            </Button>
                        </Row>
                    );
                })}
            </Section>
        </>
    );
}

function DevicesView({
    sessions,
    sessionId,
    busy,
    signOutHere,
    revokeDevice,
}: RouteProps & {
    sessions: DeviceSession[];
    sessionId: string;
    busy: boolean;
    signOutHere: () => void;
    revokeDevice: (token: string) => void;
}) {
    const here = sessions.filter((s) => s.id === sessionId);
    const others = sessions.filter((s) => s.id !== sessionId);
    const device = (s: DeviceSession) => (
        <Row
            key={s.id}
            vt={vtName("device", s.id)}
            lead={lead(deviceKind(s.userAgent ?? ""))}
            title={deviceLabel(s.userAgent ?? "")}
            sub={s.id === sessionId ? "Active now" : activeAgo(s.updatedAt)}
        >
            <Button
                variant="quiet"
                disabled={busy}
                onClick={() => (s.id === sessionId ? signOutHere() : revokeDevice(s.token))}
            >
                Sign out
            </Button>
        </Row>
    );
    return (
        <>
            <Section title="This device">{here.map(device)}</Section>
            {others.length > 0 && (
                <Section
                    title="Other devices"
                    note="Sign out any you don't recognise. It needs a new sign-in to come back."
                >
                    {others.map(device)}
                </Section>
            )}
        </>
    );
}

function AppsView({
    apps,
    busy,
    disconnectApp,
}: RouteProps & {
    apps: ReturnType<typeof connectedApps>;
    busy: boolean;
    disconnectApp: (key: string, consentIds: string[]) => void;
}) {
    return (
        <Section title="Apps" note="A connected app sees your name, email and picture.">
            {appRows(apps).map((app) => {
                const on = app.consentIds.length > 0;
                return (
                    <Row
                        key={app.key}
                        vt={vtName("app", app.key)}
                        lead={
                            <span class="lead">
                                <AppChip app={app} />
                            </span>
                        }
                        title={app.name}
                        sub={on ? <span class="ok">Connected</span> : "Not connected"}
                    >
                        {on ? (
                            <Button
                                variant="quiet"
                                disabled={busy}
                                onClick={() => disconnectApp(app.key, app.consentIds)}
                            >
                                Disconnect
                            </Button>
                        ) : (
                            app.tryUrl && (
                                // Dev has no Cadence to send you to, so the button does nothing there.
                                <Button
                                    variant="quiet"
                                    onClick={() => import.meta.env.PROD && location.assign(app.tryUrl!)}
                                >
                                    Try {app.name}
                                </Button>
                            )
                        )}
                    </Row>
                );
            })}
        </Section>
    );
}

const RELEASES: Release[] = parseChangelog(changelog);
const SHORT_DAY = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function AboutView({ onNavigate }: RouteProps & { onNavigate: (href: string) => void }) {
    const version = RELEASES.find((r) => r.date)?.version;
    return (
        <div class="about">
            <div class="chips">
                {version && <span class="page-meta">Version {version}</span>}
                <span class="page-meta">Free, always</span>
                <span class="page-meta">No tracking</span>
            </div>
            <section class="about-block">
                <h2 class="about-label">The wood</h2>
                <div class="about-card">
                    {ABOUT_NOTES.map(([title, body]) => (
                        <div key={title} class="about-note">
                            <h3>{title}</h3>
                            <p>{body}</p>
                        </div>
                    ))}
                </div>
            </section>
            <nav class="about-tiles" aria-label="More about Mistwood">
                {(["help", "terms", "privacy"] as const).map((id) => {
                    const v = viewById(id);
                    return (
                        <a key={id} class="tile" href={v.path} onClick={onNavClick(v.path, onNavigate)}>
                            <Icon name={v.icon} />
                            {v.label}
                        </a>
                    );
                })}
            </nav>
            <section class="about-block">
                <h2 class="about-label">What's new</h2>
                <div class="about-card">
                    <ol class="releases">
                        {RELEASES.map((r) => (
                            <li key={r.version} class="release">
                                <h3>
                                    {r.date ? `Version ${r.version}` : "Coming next"}
                                    {r.date && <time datetime={r.date}>{SHORT_DAY.format(new Date(r.date))}</time>}
                                </h3>
                                {r.groups.map((g, i) => (
                                    <div key={g.kind ?? i} class="release-group">
                                        {g.kind && <p class="release-kind">{g.kind}</p>}
                                        <ul>
                                            {g.items.map((item) => (
                                                <li key={item}>{item}</li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </li>
                        ))}
                    </ol>
                </div>
            </section>
        </div>
    );
}

function HelpView({ onNavigate }: RouteProps & { onNavigate: (href: string) => void }) {
    const to = (href: string, label: string) => (
        <a href={href} onClick={onNavClick(href, onNavigate)}>
            {label}
        </a>
    );
    return (
        <div class="doc">
            <DocPart n={1} title="Signing in">
                <p>
                    There are no passwords. Use Google, GitHub or a code sent to your email: each opens the same
                    account.
                </p>
            </DocPart>
            <DocPart n={2} title="What apps can see">
                <p>Only your name, email and picture. Disconnect any app from {to("/apps", "Connected apps")}.</p>
            </DocPart>
            <DocPart n={3} title="A device you don't recognise">
                <p>Sign it out from {to("/devices", "Devices")}. It needs a new sign-in to come back.</p>
            </DocPart>
            <DocPart n={4} title="Still stuck">
                <p>
                    Write to <a href="mailto:hello@mistwood.link">hello@mistwood.link</a>.
                </p>
            </DocPart>
        </div>
    );
}

function LegalView({ legal, failed }: RouteProps & { legal?: Legal; failed?: boolean }) {
    if (failed) return <Notice>Couldn't load this page. Reload to try again.</Notice>;
    if (!legal) return null;
    return (
        <div class="doc">
            {legal.sections.map((s, i) => (
                <DocPart key={s.title} n={i + 1} title={s.title} html={s.html} />
            ))}
        </div>
    );
}

function BrowseView({
    onNavigate,
    signOut,
    busy,
}: RouteProps & { onNavigate: (href: string) => void; signOut: () => void; busy: boolean }) {
    return (
        <div class="rows">
            {ABOUT_VIEWS.map((id) => {
                const v = viewById(id);
                return <NavRow key={id} href={v.path} icon={v.icon} label={v.label} onNavigate={onNavigate} />;
            })}
            <Button unstyled class="item leave" disabled={busy} onClick={signOut}>
                {lead("signout")}
                <div class="grow">
                    <b>Sign out</b>
                </div>
            </Button>
        </div>
    );
}

type Phase = "confirm" | "sent" | "failed" | "gone";

function DeleteView({
    email,
    connectedNames,
    busy,
    del,
}: RouteProps & { email: string; connectedNames: string[]; busy: boolean; del: DeleteFlow }) {
    const actor = connectedNames.length > 0 ? connectedNames.join(", ") : "Each app";
    const keepButton = (
        <Button icon="back" wide disabled={busy} onClick={del.cancelDelete}>
            Keep my account
        </Button>
    );
    return (
        <>
            <Section
                title="What happens"
                note={`${actor} erases your data first, then Mistwood forgets you. If anything doesn't finish, you'll see what and can try again.`}
            />
            {del.phase === "confirm" && (
                <>
                    {del.error && <Notice>{del.error}</Notice>}
                    <Section title="Prove it's you" note={`We'll send a code to ${email}.`}>
                        <Button variant="lit" wide disabled={busy} onClick={del.sendCode}>
                            Send me a code
                        </Button>
                    </Section>
                </>
            )}
            {del.phase === "sent" && (
                <div class="stack-lg">
                    <form class="danger-zone" onSubmit={del.deleteAccount}>
                        <CodeField
                            id="delete-code"
                            label={`Enter the code we sent to ${email}`}
                            value={del.code}
                            onInput={del.setCode}
                            autofocus
                            error={del.error}
                        />
                        <Button variant="lit" type="submit" wide disabled={busy || del.code.length < 6}>
                            Delete account
                        </Button>
                    </form>
                    {keepButton}
                </div>
            )}
            {del.phase === "failed" && (
                <div class="stack-lg">
                    {del.error && <Notice>{del.error}</Notice>}
                    <Button variant="lit" wide disabled={busy} onClick={del.runDelete}>
                        Try again
                    </Button>
                    {keepButton}
                </div>
            )}
        </>
    );
}

const DELETE_STATUS: Record<number, { nextPhase?: Phase; message?: string; redirect?: boolean }> = {
    204: { nextPhase: "gone" },
    401: { redirect: true },
    429: { message: TOO_MANY },
    403: { nextPhase: "sent", message: "That code isn't right or has expired. Check it or ask for a new one." },
};

async function resolveDeleteOutcome(response: Response | undefined) {
    const status = response?.status;
    if (status && status in DELETE_STATUS) return DELETE_STATUS[status];
    if (status === 502 && response) {
        const { failed = [] } = (await response.json().catch(() => ({}))) as { failed?: string[] };
        return {
            nextPhase: "failed" as Phase,
            message:
                failed.length > 0
                    ? `${failed.join(", ")} didn't finish erasing. Nothing was deleted from Mistwood. Try again in a minute.`
                    : "Mistwood couldn't finish deleting your account. Try again in a minute.",
        };
    }
    return { nextPhase: "failed" as Phase, message: "Deleting isn't available right now. Try again in a minute." };
}

function useCardTransition(path: string, route: (href: string) => void) {
    const headingRef = useRef<HTMLHeadingElement>(null);
    // The page leaves (view-out), then the next one enters; a view transition would snapshot the glass and drop its blur.
    const [leaving, setLeaving] = useState<string | null>(null);
    const fromHeight = useRef(0);

    const navigate = (href: string) => {
        if (href === (leaving ?? path)) return;
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            route(href);
            fromHeight.current = -1;
        } else setLeaving(href);
    };
    const onLeft = (event: AnimationEvent) => {
        if (!leaving || event.target !== event.currentTarget) return;
        fromHeight.current = (event.currentTarget as HTMLElement).parentElement!.offsetHeight;
        route(leaving);
        setLeaving(null);
    };
    const heading = (el: HTMLHeadingElement | null) => {
        headingRef.current = el;
        const from = fromHeight.current;
        if (!el || !from) return;
        fromHeight.current = 0;
        el.focus();
        const door = el.closest<HTMLElement>(".door")!;
        if (from > 0 && from !== door.offsetHeight) {
            const timing = { duration: 280, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };
            door.animate([{ height: `${from}px` }, { height: `${door.offsetHeight}px` }], timing);
            el.closest(".card-body")!.animate({ overflowY: ["hidden", "hidden"] }, timing);
        }
    };
    return { headingRef, leaving, navigate, onLeft, heading };
}

function useDeleteFlow(
    email: string,
    setBusy: (v: boolean) => void,
    route: (href: string) => void,
    focusHeading: () => void,
) {
    const [phase, setPhase] = useState<Phase>("confirm");
    const [code, setCode] = useState("");
    const [error, setError] = useState("");

    const cancelDelete = () =>
        transition(() => {
            setPhase("confirm");
            setCode("");
            setError("");
            route("/");
        }, focusHeading);

    const sendCode = async () => {
        setBusy(true);
        setError("");
        const { error: failed } = await auth.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
        setBusy(false);
        if (failed) return setError(rateLimitMessage(failed.status, "Couldn't send a code. Try again in a minute."));
        transition(() => setPhase("sent"));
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
        const outcome = await resolveDeleteOutcome(response);
        if (outcome.redirect) return location.replace("/sign-in");
        if (outcome.nextPhase === "gone") return transition(() => setPhase("gone"));
        if (outcome.nextPhase === "failed") {
            return transition(() => {
                setError(outcome.message ?? "");
                setPhase("failed");
            });
        }
        if (outcome.nextPhase) setPhase(outcome.nextPhase);
        if (outcome.message) setError(outcome.message);
    };

    const deleteAccount = (event: SubmitEvent) => {
        event.preventDefault();
        return runDelete();
    };

    return { phase, code, setCode, error, cancelDelete, sendCode, runDelete, deleteAccount };
}

function useLegalDocs(view: View) {
    const [legalDocs, setLegalDocs] = useState<Partial<Record<LegalName, Legal | null>>>({});
    const isLegal = view === "terms" || view === "privacy";
    const ref = isLegal
        ? (el: HTMLElement | null) => {
              if (!el || view in legalDocs) return;
              const cached = legalCache.get(view);
              if (cached) return setLegalDocs((prev) => (view in prev ? prev : { ...prev, [view]: cached }));
              loadLegal(view).then((doc) => setLegalDocs((prev) => ({ ...prev, [view]: doc })));
          }
        : undefined;
    const get = (which: LegalName) => legalDocs[which] ?? legalCache.get(which);
    return { ref, active: isLegal ? get(view) : undefined, get, failed: (w: LegalName) => legalDocs[w] === null };
}

const CardHead = ({
    heading,
    label,
    lede,
    updated,
}: {
    heading: (el: HTMLHeadingElement | null) => void;
    label: string;
    lede?: string;
    updated?: string;
}) => (
    <header class="page-head">
        <h1 ref={heading} tabIndex={-1}>
            {label}
        </h1>
        {lede && <p class="soft">{lede}</p>}
        {updated && <p class="page-meta">{updated}</p>}
    </header>
);

export function Account({ initial }: { initial: AccountData }) {
    const { path, route } = useLocation();
    const { headingRef, leaving, navigate, onLeft, heading } = useCardTransition(path, route);
    const [data, setData] = useState(initial);
    const [name, setName] = useState(initial.user.name);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState("");
    const { user, sessionId, linked, sessions, consents, partial } = data;
    const del = useDeleteFlow(user.email, setBusy, route, () => headingRef.current?.focus());

    const meta = VIEWS.find((v) => v.path === path) ?? VIEWS[0];
    const view = meta.id;
    const legal = useLegalDocs(view);

    const refresh = async () => {
        const next = await loadAccount();
        if (!next) return location.replace("/sign-in");
        transition(() => {
            setData(next);
            setName(next.user.name);
        });
    };

    const attempt = async (fn: () => Promise<string | undefined>, reload = false) => {
        setBusy(true);
        setActionError("");
        const err = await fn();
        if (err) setActionError(err);
        if (reload) await refresh();
        if (err || reload) setBusy(false);
    };

    const run = (action: Promise<{ error: { status: number } | null }>, fallback: string) =>
        attempt(async () => {
            const { error: failed } = await action;
            if (failed) return rateLimitMessage(failed.status, fallback);
            await refresh();
            setBusy(false);
            return undefined;
        });

    const savePicture = (webp: Blob) =>
        attempt(async () => {
            const failed = "Couldn't save your picture. Try again.";
            const res = await fetch("/api/account/picture", {
                method: "PUT",
                headers: { "content-type": "image/webp" },
                body: webp,
            }).catch(() => undefined);
            const url = res?.ok ? ((await res.json().catch(() => null)) as { url?: string } | null)?.url : undefined;
            if (!url) return rateLimitMessage(res?.status, failed);
            const { error } = await auth.updateUser({ image: url });
            if (error) return rateLimitMessage(error.status, failed);
            await refresh();
            setBusy(false);
            return undefined;
        });

    const signOutHere = () => attempt(() => signOutEverywhere("/sign-in"));

    const disconnectApp = (key: string, consentIds: string[]) =>
        attempt(async () => {
            // The app ends its sessions first, so a failure keeps the row for a retry.
            const failed = (await notifyRevoke("disconnected", key))
                ? (await Promise.all(consentIds.map((id) => auth.oauth2.deleteConsent({ id })))).find((r) => r.error)
                      ?.error
                : { status: 0 };
            return failed ? rateLimitMessage(failed.status, "Couldn't disconnect that app. Try again.") : undefined;
        }, true);

    const connectProvider = (id: "google" | "github", label: string) =>
        attempt(async () => {
            const { error: failed } = await auth.linkSocial({ provider: id, callbackURL: location.href });
            return failed ? rateLimitMessage(failed.status, `Couldn't connect ${label}. Try again.`) : undefined;
        });

    if (del.phase === "gone") {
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

    const connected = connectedApps(consents);
    const noticeText = actionError || (partial ? "Some account details couldn't load. Reload to try again." : "");

    return (
        <div class="shell">
            <Side onNavigate={navigate} pending={leaving} signOut={signOutHere} busy={busy} />
            <main class="stage">
                <article class="door account" data-view={view}>
                    <div
                        class="card-body"
                        key={view}
                        data-leaving={leaving ? "" : undefined}
                        onAnimationEnd={onLeft}
                        ref={legal.ref}
                    >
                        <CardHead
                            heading={heading}
                            label={meta.label}
                            lede={legal.active?.lede ?? meta.lede}
                            updated={legal.active?.updated}
                        />
                        {noticeText && <Notice vt="account-notice">{noticeText}</Notice>}
                        <Router>
                            <ProfileView
                                path="/"
                                default
                                user={user}
                                name={name}
                                setName={setName}
                                busy={busy}
                                onNavigate={navigate}
                                saveImage={savePicture}
                                saveName={(event) => {
                                    event.preventDefault();
                                    run(auth.updateUser({ name: name.trim() }), "Couldn't save your name. Try again.");
                                }}
                            />
                            <WaysView
                                path="/ways"
                                email={user.email}
                                linked={linked}
                                busy={busy}
                                onRemove={(id, label) =>
                                    run(auth.unlinkAccount({ providerId: id }), `Couldn't remove ${label}. Try again.`)
                                }
                                onConnect={connectProvider}
                            />
                            <DevicesView
                                path="/devices"
                                sessions={sessions}
                                sessionId={sessionId}
                                busy={busy}
                                signOutHere={signOutHere}
                                revokeDevice={(token) =>
                                    run(auth.revokeSession({ token }), "Couldn't sign out that device. Try again.")
                                }
                            />
                            <AppsView path="/apps" apps={connected} busy={busy} disconnectApp={disconnectApp} />
                            <AboutView path="/about" onNavigate={navigate} />
                            <HelpView path="/help" onNavigate={navigate} />
                            <LegalView path="/about/terms" legal={legal.get("terms")} failed={legal.failed("terms")} />
                            <LegalView
                                path="/about/privacy"
                                legal={legal.get("privacy")}
                                failed={legal.failed("privacy")}
                            />
                            <BrowseView path="/more" onNavigate={navigate} signOut={signOutHere} busy={busy} />
                            <DeleteView
                                path="/delete"
                                email={user.email}
                                connectedNames={connected.map((app) => app.name)}
                                busy={busy}
                                del={del}
                            />
                        </Router>
                    </div>
                    <i class="door-frost" aria-hidden="true" />
                </article>
            </main>
        </div>
    );
}
