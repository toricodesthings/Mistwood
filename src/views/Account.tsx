import { render, type ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { LocationProvider, Router, useLocation } from "preact-iso";
import { appRows, connectedApps } from "../apps";
import changelog from "../../CHANGELOG.md?raw";
import privacyHtml from "../../privacy.html?raw";
import termsHtml from "../../terms.html?raw";
import { parseChangelog, type Release } from "../changelog";
import {
    TOO_MANY,
    auth,
    notifyRevoke,
    rateLimitMessage,
    signOut,
    signOutDevice,
    type Consent,
    type DeviceSession,
    type SessionUser,
} from "../auth";
import { deviceKind, deviceLabel } from "../device";
import {
    loadSettings,
    prefersReducedMotion,
    previewTheme,
    saveSettings,
    settingsEqual,
    syncAppliedTheme,
    systemTheme,
    type ThemeChoice,
} from "../settings";
import { setHold } from "../steady";
import { transition, vtName } from "../transition";
import { AppChip } from "../ui/AppChip";
import { AvatarEditor } from "../ui/AvatarEditor";
import { CodeField } from "../ui/CodeField";
import { dockScrub } from "../ui/dockScrub";
import { Field } from "../ui/Field";
import { Icon, Mark, MarkSvg, type IconName } from "../ui/Icon";
import { Notice } from "../ui/Notice";
import { ThemePicker } from "../ui/ThemePicker";
import { Button } from "../ui/primitives/Button";
import { cx } from "../ui/primitives/cx";
import { Input } from "../ui/primitives/Input";
import { Switch } from "../ui/primitives/Switch";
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
    | "settings"
    | "about"
    | "help"
    | "terms"
    | "privacy"
    | "browse"
    | "delete";

export const VIEWS: { id: View; path: string; icon: IconName; label: string; lede?: string }[] = [
    { id: "profile", path: "/", icon: "user", label: "Profile", lede: "How you appear in every app in the wood." },
    {
        id: "ways",
        path: "/ways",
        icon: "idcard",
        label: "Ways to sign in",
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
        lede: "Apps you let in. Each keeps its own data.",
    },
    {
        id: "settings",
        path: "/settings",
        icon: "sliders",
        label: "Settings",
        lede: "How Mistwood looks and moves on this device.",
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
        lede: "Settings, about, help, and the fine print.",
    },
    { id: "delete", path: "/delete", icon: "alert", label: "Delete account", lede: "This can't be undone." },
];

const viewById = (id: View) => VIEWS.find((v) => v.id === id)!;
const PROVIDERS: { id: "google" | "github"; name: string; icon: IconName }[] = [
    { id: "google", name: "Google", icon: "google" },
    { id: "github", name: "GitHub", icon: "github" },
];
const ABOUT_VIEWS: View[] = ["about", "help", "terms", "privacy"];
const BROWSE_VIEWS = new Set<View>(["settings", "delete", ...ABOUT_VIEWS]);

export function isCurrentNavLink(id: View, view: View): boolean {
    if (id === view) return true;
    if (id === "settings") return view === "delete";
    if (id === "browse") return BROWSE_VIEWS.has(view);
    return false;
}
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
type LegalTag = "p" | "ul" | "ol" | "li" | "a" | "strong" | "em" | "code";
type LegalNode = string | { tag: LegalTag; href?: string; children: LegalNode[] };
type Legal = { lede: string; updated: string; sections: { title: string; nodes: LegalNode[] }[] };
const LEGAL_HTML: Record<LegalName, string> = { terms: termsHtml, privacy: privacyHtml };
const legalCache = new Map<LegalName, Legal>();
const LEGAL_TAGS = new Set<string>(["p", "ul", "ol", "li", "a", "strong", "em", "code"]);

function sanitizeLegalHref(raw: string | null): string | undefined {
    if (!raw) return undefined;
    if (raw === "/terms") return "/about/terms";
    if (raw === "/privacy") return "/about/privacy";
    if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
    if (raw.startsWith("mailto:")) return raw;
    return undefined;
}

function toLegalNode(node: ChildNode): LegalNode | undefined {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
    if (node.nodeType !== Node.ELEMENT_NODE) return undefined;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (!LEGAL_TAGS.has(tag)) return undefined;
    const children = [...el.childNodes].map(toLegalNode).filter((child): child is LegalNode => child !== undefined);
    const href = tag === "a" ? sanitizeLegalHref(el.getAttribute("href")) : undefined;
    return { tag: tag as LegalTag, ...(href ? { href } : {}), children };
}

function renderLegalNodes(nodes: LegalNode[]): ComponentChildren {
    return nodes.map((node, index) => {
        if (typeof node === "string") return node;
        const children = renderLegalNodes(node.children);
        switch (node.tag) {
            case "p":
                return <p key={index}>{children}</p>;
            case "ul":
                return <ul key={index}>{children}</ul>;
            case "ol":
                return <ol key={index}>{children}</ol>;
            case "li":
                return <li key={index}>{children}</li>;
            case "a":
                return (
                    <a key={index} href={node.href}>
                        {children}
                    </a>
                );
            case "strong":
                return <strong key={index}>{children}</strong>;
            case "em":
                return <em key={index}>{children}</em>;
            case "code":
                return <code key={index}>{children}</code>;
        }
    });
}

export function parseLegal(html: string): Legal {
    const tidy = (t: string) => t.replace(/\s+/g, " ").trim();
    const article = new DOMParser().parseFromString(html, "text/html").querySelector("article")!;
    return {
        lede: tidy(article.querySelector(":scope > .soft")!.textContent!),
        updated: tidy(article.querySelector("time")!.textContent!),
        sections: [...article.querySelectorAll("section")].map((s) => ({
            title: tidy(s.querySelector("h2")!.textContent!),
            nodes: [...s.childNodes]
                .filter((c) => c.nodeType === Node.ELEMENT_NODE && c.nodeName !== "H2")
                .map(toLegalNode)
                .filter((node): node is LegalNode => node !== undefined),
        })),
    };
}

function getLegal(view: View): Legal | undefined {
    if (view !== "terms" && view !== "privacy") return undefined;
    let legal = legalCache.get(view);
    if (!legal) {
        legal = parseLegal(LEGAL_HTML[view]);
        legalCache.set(view, legal);
    }
    return legal;
}

// All four reads start together; nothing waits on another.
export function openAccount(root: HTMLElement, play: boolean) {
    document.title = "Your account · Mistwood";
    // The page's script may run before the wood below it has arrived.
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => arrive(play), { once: true });
    else arrive(play);
    void loadAccount().then((initial) =>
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

const DocPart = ({ n, title, children }: { n: number; title: string; children: ComponentChildren }) => (
    <section class="doc-part">
        <h2>
            <span class="doc-num" aria-hidden="true">
                {String(n).padStart(2, "0")}
            </span>
            {title}
        </h2>
        <div class="doc-body">{children}</div>
    </section>
);

type RouteProps = { path?: string; default?: boolean };
type Phase = "confirm" | "sent" | "failed" | "gone";

interface AccountCtx {
    data: AccountData;
    connected: ReturnType<typeof connectedApps>;
    name: string;
    setName: (v: string) => void;
    busy: boolean;
    navigate: (href: string) => void;
    run: (action: Promise<{ error: { status: number } | null }>, fallback: string) => void;
    savePicture: (webp: Blob) => void;
    signOutHere: () => void;
    disconnectApp: (key: string, consentIds: string[]) => void;
    connectProvider: (id: "google" | "github", label: string) => void;
    del: ReturnType<typeof useDeleteFlow>;
}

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
    const pillRef = useRef<HTMLElement | null>(null);
    const observerRef = useRef<ResizeObserver | null>(null);

    const placePill = (animate: boolean, target?: HTMLElement | null) => {
        const pill = pillRef.current;
        if (!pill) return;
        const side = pill.parentElement!;
        const linkEl =
            target ??
            [...side.querySelectorAll<HTMLElement>('.rail-link[aria-current="page"]')].find((el) => el.offsetWidth > 0);
        if (!linkEl) return;
        const sr = side.getBoundingClientRect();
        const lr = linkEl.getBoundingClientRect();
        if (!animate) pill.removeAttribute("data-live");
        pill.style.setProperty("--w", `${lr.width}px`);
        pill.style.translate = `${lr.left - sr.left + side.scrollLeft}px ${lr.top - sr.top + side.scrollTop}px`;
        if (!animate) {
            pill.getBoundingClientRect();
            pill.setAttribute("data-live", "");
        }
    };

    const mountPill = (el: HTMLElement | null) => {
        pillRef.current = el;
        observerRef.current?.disconnect();
        observerRef.current = null;
        if (!el || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(() => placePill(false));
        observer.observe(el.parentElement!);
        observerRef.current = observer;
    };

    // Held in state so a re-render mid-gesture keeps the same press.
    const [scrub] = useState(() => dockScrub((item) => placePill(true, item)));

    const link = (id: View) => {
        const { path: href, icon, label } = viewById(id);
        const current = isCurrentNavLink(id, view);
        return (
            <a
                key={id}
                href={href}
                class={cx("rail-link", id === "browse" && "phone-only", id === "settings" && "desktop-only")}
                aria-current={current ? "page" : undefined}
                ref={
                    current
                        ? (el) => {
                              if (el && el.offsetWidth > 0)
                                  placePill(pillRef.current?.hasAttribute("data-live") ?? false);
                          }
                        : undefined
                }
                onClick={onNavClick(href, onNavigate)}
            >
                <Icon name={icon} />
                <span class="long">{label}</span>
            </a>
        );
    };
    return (
        <aside class="side" {...scrub}>
            <i class="side-pill" aria-hidden="true" ref={mountPill} />
            <a class="side-head" href="/" onClick={onNavClick("/", onNavigate)}>
                <MarkSvg />
                <span>Mistwood</span>
            </a>
            <nav class="side-nav" aria-label="Your account">
                <div class="side-group" role="group" aria-labelledby="nav-account">
                    <p class="side-label" id="nav-account">
                        Account
                    </p>
                    {(["profile", "ways", "devices", "apps", "settings", "browse"] as const).map(link)}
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

function ProfileView({ ctx }: RouteProps & { ctx: AccountCtx }) {
    const [failedImage, setFailedImage] = useState<string | null>(null);
    const { user } = ctx.data;
    return (
        <>
            <Section title="Signed in as">
                <div class="item">
                    <AvatarEditor busy={ctx.busy} onApply={ctx.savePicture}>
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
                <form
                    class="row"
                    onSubmit={(event) => {
                        event.preventDefault();
                        ctx.run(auth.updateUser({ name: ctx.name.trim() }), "Couldn't save your name. Try again.");
                    }}
                >
                    <Input
                        style={{ flex: 1 }}
                        value={ctx.name}
                        onInput={(e) => ctx.setName(e.currentTarget.value)}
                        autocomplete="name"
                        aria-label="Name"
                        required
                    />
                    <Button type="submit" disabled={ctx.busy || !ctx.name.trim() || ctx.name.trim() === user.name}>
                        Save
                    </Button>
                </form>
            </Section>
        </>
    );
}

function WaysView({ ctx }: RouteProps & { ctx: AccountCtx }) {
    return (
        <>
            <Section title="Always on">
                <Row
                    lead={lead("mail")}
                    title="Email code"
                    sub={
                        <>
                            Sent to <span class="hl">{ctx.data.user.email}</span>
                        </>
                    }
                />
            </Section>
            <Section title="Linked accounts" note="Sign in with one tap instead of waiting for a code.">
                {PROVIDERS.map(({ id, name: label, icon }) => {
                    const on = ctx.data.linked.includes(id);
                    return (
                        <Row
                            key={id}
                            lead={lead(icon)}
                            title={label}
                            sub={on ? <span class="ok">Connected</span> : "Not connected"}
                        >
                            <Button
                                variant={on ? "quiet" : undefined}
                                disabled={ctx.busy}
                                onClick={() =>
                                    on
                                        ? ctx.run(
                                              auth.unlinkAccount({ providerId: id }),
                                              `Couldn't remove ${label}. Try again.`,
                                          )
                                        : ctx.connectProvider(id, label)
                                }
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

function DevicesView({ ctx }: RouteProps & { ctx: AccountCtx }) {
    const { sessions, sessionId } = ctx.data;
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
                disabled={ctx.busy}
                onClick={() =>
                    s.id === sessionId
                        ? ctx.signOutHere()
                        : ctx.run(signOutDevice(s), "Couldn't sign out that device. Try again.")
                }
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

function AppsView({ ctx }: RouteProps & { ctx: AccountCtx }) {
    return (
        <Section title="Apps" note="A connected app sees your name, email and picture.">
            {appRows(ctx.connected).map((app) => {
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
                                disabled={ctx.busy}
                                onClick={() => ctx.disconnectApp(app.key, app.consentIds)}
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

function LegalView({ name }: RouteProps & { name: LegalName }) {
    const legal = getLegal(name)!;
    return (
        <div class="doc">
            {legal.sections.map((s, i) => (
                <DocPart key={s.title} n={i + 1} title={s.title}>
                    {renderLegalNodes(s.nodes)}
                </DocPart>
            ))}
        </div>
    );
}

function SettingsView({ ctx }: RouteProps & { ctx: AccountCtx }) {
    const [saved, setSaved] = useState(loadSettings);
    const [draft, setDraft] = useState(saved);
    const onUnmount = useRef((el: HTMLDivElement | null) => {
        if (!el) syncAppliedTheme();
    }).current;
    const dirty = !settingsEqual(draft, saved);

    const onThemeChange = (theme: ThemeChoice) => {
        setDraft((current) => ({ ...current, theme }));
        previewTheme(theme);
    };

    const discard = () => {
        setDraft(saved);
        previewTheme(saved.theme);
    };

    const apply = () => {
        saveSettings(draft);
        setSaved(draft);
    };

    return (
        <div class="stack-lg" ref={onUnmount}>
            <Section title="Appearance" note="Preview changes right away. Press Apply to remember them on this device.">
                <ThemePicker value={draft.theme} systemTheme={systemTheme()} onChange={onThemeChange} />
            </Section>
            <Section title="Motion & glass" note="Changes take effect once you press Apply.">
                <Row
                    lead={lead("refresh")}
                    title="Reduced motion"
                    sub="Turns off wood motion, parallax, and page transitions."
                >
                    <Switch
                        id="setting-reduced-motion"
                        aria-label="Reduced motion"
                        checked={draft.reducedMotion}
                        onCheckedChange={(checked) => setDraft((current) => ({ ...current, reducedMotion: checked }))}
                    />
                </Row>
                <Row
                    lead={lead("privacy")}
                    title="Reduced transparency"
                    sub="Replaces frosted glass with a solid surface."
                >
                    <Switch
                        id="setting-reduced-transparency"
                        aria-label="Reduced transparency"
                        checked={draft.reducedTransparency}
                        onCheckedChange={(checked) =>
                            setDraft((current) => ({ ...current, reducedTransparency: checked }))
                        }
                    />
                </Row>
            </Section>
            <div class="settings-actions">
                <Button variant="quiet" disabled={!dirty} onClick={discard}>
                    Discard
                </Button>
                <Button variant="lit" disabled={!dirty} onClick={apply}>
                    Apply
                </Button>
            </div>
            <Section title="Leave Mistwood" note="Every app erases your data first, then Mistwood forgets you.">
                <NavRow href="/delete" icon="alert" label="Delete account" danger onNavigate={ctx.navigate} />
            </Section>
        </div>
    );
}

function BrowseView({ ctx }: RouteProps & { ctx: AccountCtx }) {
    return (
        <div class="rows">
            <NavRow href="/settings" icon="sliders" label="Settings" onNavigate={ctx.navigate} />
            {ABOUT_VIEWS.map((id) => {
                const v = viewById(id);
                return <NavRow key={id} href={v.path} icon={v.icon} label={v.label} onNavigate={ctx.navigate} />;
            })}
            <Button unstyled class="item leave" disabled={ctx.busy} onClick={ctx.signOutHere}>
                {lead("signout")}
                <div class="grow">
                    <b>Sign out</b>
                </div>
            </Button>
        </div>
    );
}

export const DELETE_PHRASE = "delete my account";

export function matchesDeletePhrase(value: string): boolean {
    return value.trim().toLowerCase() === DELETE_PHRASE;
}

function DeleteView({ ctx }: RouteProps & { ctx: AccountCtx }) {
    const { del, busy } = ctx;
    const email = ctx.data.user.email;
    const names = ctx.connected.map((app) => app.name);
    const keepButton = (
        <Button icon="back" wide disabled={busy} onClick={del.cancelDelete}>
            Keep my account
        </Button>
    );
    return (
        <>
            <Section
                title="What happens"
                note={`${names.length > 0 ? names.join(", ") : "Each app"} erases your data first, then Mistwood forgets you. If anything doesn't finish, you'll see what and can try again.`}
            />
            {del.phase === "confirm" && (
                <>
                    {del.error && <Notice>{del.error}</Notice>}
                    <Section title="Prove it's you" note={`We'll send a code to ${email}.`}>
                        <Button
                            variant="lit"
                            wide
                            disabled={busy}
                            onClick={() => {
                                void del.sendCode();
                            }}
                        >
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
                        <Field
                            id="delete-phrase"
                            label={`Type "${DELETE_PHRASE}" to confirm`}
                            value={del.phrase}
                            onInput={del.setPhrase}
                            placeholder={DELETE_PHRASE}
                            autocomplete="off"
                            required
                        />
                        <Button
                            variant="lit"
                            type="submit"
                            wide
                            disabled={busy || del.code.length < 6 || !matchesDeletePhrase(del.phrase)}
                        >
                            Delete account
                        </Button>
                    </form>
                    {keepButton}
                </div>
            )}
            {del.phase === "failed" && (
                <div class="stack-lg">
                    {del.error && <Notice>{del.error}</Notice>}
                    <Button
                        variant="lit"
                        wide
                        disabled={busy}
                        onClick={() => {
                            void del.runDelete();
                        }}
                    >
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
    // The page leaves (view-out), then the next one enters; both stay compositor-only and never animate card height.
    const [leaving, setLeaving] = useState<string | null>(null);
    const shouldFocus = useRef(false);
    const holdTimer = useRef(0);

    const releaseHold = () => {
        if (holdTimer.current) {
            clearTimeout(holdTimer.current);
            holdTimer.current = 0;
        }
        setHold("nav", false);
    };

    const navigate = (href: string) => {
        if (href === (leaving ?? path)) return;
        syncAppliedTheme();
        if (prefersReducedMotion()) {
            route(href);
            shouldFocus.current = true;
            return;
        }
        setHold("nav", true);
        if (holdTimer.current) clearTimeout(holdTimer.current);
        holdTimer.current = window.setTimeout(releaseHold, 450);
        setLeaving(href);
    };

    const onBodyAnimationEnd = (event: AnimationEvent) => {
        if (event.target !== event.currentTarget) return;
        if (leaving) {
            route(leaving);
            setLeaving(null);
            shouldFocus.current = true;
            return;
        }
        releaseHold();
    };

    const heading = (el: HTMLHeadingElement | null) => {
        headingRef.current = el;
        if (!el || !shouldFocus.current) return;
        shouldFocus.current = false;
        el.focus({ preventScroll: true });
    };
    return { headingRef, leaving, navigate, onBodyAnimationEnd, heading };
}

function useDeleteFlow(
    email: string,
    setBusy: (v: boolean) => void,
    route: (href: string) => void,
    focusHeading: () => void,
) {
    const [phase, setPhase] = useState<Phase>("confirm");
    const [code, setCode] = useState("");
    const [phrase, setPhrase] = useState("");
    const [error, setError] = useState("");

    const cancelDelete = () =>
        transition(() => {
            setPhase("confirm");
            setCode("");
            setPhrase("");
            setError("");
            route("/settings");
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
        if (code.length < 6 || !matchesDeletePhrase(phrase)) return;
        void runDelete();
    };

    return { phase, code, setCode, phrase, setPhrase, error, cancelDelete, sendCode, runDelete, deleteAccount };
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
    const { headingRef, leaving, navigate, onBodyAnimationEnd, heading } = useCardTransition(path, route);
    const [data, setData] = useState(initial);
    const [name, setName] = useState(initial.user.name);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState("");
    const del = useDeleteFlow(data.user.email, setBusy, route, () =>
        headingRef.current?.focus({ preventScroll: true }),
    );

    const meta = VIEWS.find((v) => v.path === path) ?? VIEWS[0];
    const activeLegal = getLegal(meta.id);

    const refresh = async () => {
        const next = await loadAccount();
        if (!next) return location.replace("/sign-in");
        transition(() => {
            setData(next);
            setName(next.user.name);
        });
    };

    const attempt = (fn: () => Promise<string | undefined>, reload = false) => {
        void (async () => {
            setBusy(true);
            setActionError("");
            const err = await fn();
            if (err) setActionError(err);
            if (reload) await refresh();
            if (err || reload) setBusy(false);
        })();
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

    const signOutHere = () => attempt(() => signOut());

    const disconnectApp = (key: string, consentIds: string[]) =>
        attempt(async () => {
            // The app ends its sessions first, so a failure keeps the row for a retry.
            const failed = (await notifyRevoke("disconnected", { appId: key }))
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

    const ctx: AccountCtx = {
        data,
        connected: connectedApps(data.consents),
        name,
        setName,
        busy,
        navigate,
        run,
        savePicture,
        signOutHere,
        disconnectApp,
        connectProvider,
        del,
    };
    const noticeText = actionError || (data.partial ? "Some account details couldn't load. Reload to try again." : "");

    return (
        <div class="shell">
            <Side onNavigate={navigate} pending={leaving} signOut={signOutHere} busy={busy} />
            <main class="stage">
                <article class="door account" data-view={meta.id}>
                    <div
                        class="card-body"
                        key={meta.id}
                        data-leaving={leaving ? "" : undefined}
                        onAnimationEnd={onBodyAnimationEnd}
                    >
                        <CardHead
                            heading={heading}
                            label={meta.label}
                            lede={activeLegal?.lede ?? meta.lede}
                            updated={activeLegal?.updated}
                        />
                        {noticeText && <Notice vt="account-notice">{noticeText}</Notice>}
                        <Router>
                            <ProfileView path="/" default ctx={ctx} />
                            <WaysView path="/ways" ctx={ctx} />
                            <DevicesView path="/devices" ctx={ctx} />
                            <AppsView path="/apps" ctx={ctx} />
                            <SettingsView path="/settings" ctx={ctx} />
                            <AboutView path="/about" onNavigate={navigate} />
                            <HelpView path="/help" onNavigate={navigate} />
                            <LegalView path="/about/terms" name="terms" />
                            <LegalView path="/about/privacy" name="privacy" />
                            <BrowseView path="/more" ctx={ctx} />
                            <DeleteView path="/delete" ctx={ctx} />
                        </Router>
                    </div>
                    <i class="door-frost" aria-hidden="true" />
                </article>
            </main>
        </div>
    );
}
