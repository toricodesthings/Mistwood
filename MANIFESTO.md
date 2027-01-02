# Mistwood Manifesto

> **One account for every little app in the wood.** It knows who you are, and nothing else.

These are the golden rules. They are binding, for people and agents alike.

- **When to read it:** before any breaking change, and before any change a user can see (UI, copy, sign-in, consent, deletion, emails).
- **Precedence:** the manifesto decides *what* and *why*. `AGENTS.md` decides *how* the code does it. If a request conflicts with a rule here, stop and say which rule.
- **Changes:** rare and deliberate. Edit in place; never append.

**Mistwood is a front door, not a place to stay.** People come to it for a few seconds: to sign in, to let an app in, or to tidy their account. It should feel like stepping through a quiet, misty wood into the app they actually wanted. The best visit to Mistwood is a short one.

**Success test:** someone signs in to a new app in the family, approves it in one tap, and never once wonders who sees their data. Months later they open their account page and understand every line on it without help.

---

## 1. The family

Mistwood serves a small family of free apps: Cadence, Wisp, Mixlog, and whatever comes next. **No app is the provider.** Every app, including the first one, is a guest at the same door with the same rights.

- **First-party only.** Only apps in the family can use "Sign in with Mistwood". There is no public developer program and no third-party client.
- **Each app keeps its own data.** Tasks stay in Cadence, settings stay in Wisp. Mistwood never stores, relays or joins app data, and apps never share data through it.
- **Your picture travels, and each app can keep its own.** Mistwood holds your profile picture and every connected app receives it, Cadence included. An app may save its own copy so you can change your picture there; that change shows only in that app and never flows back to Mistwood.
- **Apps decide if they need an account.** Mistwood never pushes an app to require sign-in. An app that works without an account (Wisp) keeps working without one.

---

## 2. The invariant and the laws

**Invariant: Mistwood knows who you are, never what you do.** It holds your name, email, picture, how you sign in, your devices and which apps you let in. Nothing else, ever.

| # | Law | Means |
|---|---|---|
| 1 | **Identity only** | No app data, no activity history, no profile beyond what sign-in needs. No cross-app tracking, no analytics, no telemetry. The one table of Mistwood's own holds profile pictures and nothing else. |
| 2 | **Apps are equals** | Every app gets a token for its own backend only. No app gets a master key, a back channel or a privileged scope. |
| 3 | **You hold the keys** | Every device and every connected app is listed, and each can be removed in one tap. What Mistwood stores about you is all visible on your account page. |
| 4 | **Ask once, honestly** | The allow screen says exactly which app is asking and what it will see, in plain words. Nothing pre-ticked, no dark patterns, no nagging to connect more apps. |
| 5 | **Leave cleanly** | Deleting your account deletes it everywhere: every app erases your data first, then Mistwood forgets you. It finishes, or it tells you plainly what didn't and lets you retry. |
| 6 | **No passwords** | Sign in with Google, GitHub or a code sent to your email. Nothing to remember, nothing to leak, no reset flows. |
| 7 | **Instant** | The front door must never be the slow part of signing in. See §4. |
| 8 | **Calm before power** | Priority: **clarity → calm → confidence → speed → power**. Never reversed. |

---

## 3. Behaviour

- **One page, one purpose.** Sign in, Allow, Account. Each page has one obvious action. No dashboards, no tabs, no feeds.
- **Destructive actions prove it's you.** Deleting the account needs a fresh code from your email. A stolen session alone can't delete anything.
- **Failure is neutral.** A code that expired, a provider that's down, an app that didn't answer: say what happened once, in plain words, and offer one next step. Never blame the person.
- **Same words everywhere.** "Mistwood account", "sign in", "allow", "disconnect", "sign out", "delete". Never "login", "authorize", "grant", "OAuth" or "token" in the UI.
- **Emails are rare and plain.** Only sign-in codes. No newsletters, no "we miss you", no marketing, ever.

---

## 4. Instant

Mistwood is measured by the latency it adds to signing in, not by its size. Download weight barely matters; extra round trips do.

- **A returning person never sees Mistwood.** When an app sends someone who is already signed in, the Worker continues the flow on the server and redirects straight back: no page, no JavaScript, one upstream call.
- **No waterfalls.** Every request a view needs starts at once, in parallel. Nothing waits on something it doesn't depend on.
- **Static and cached.** Pages and assets come from the edge with immutable hashed files. Fonts never block text.
- **No third-party origins in the page.** No CDN, analytics, font service, tag manager or embedded widget: each is a new connection and a privacy leak. Provider avatars are the one exception, shown only on the account page.

---

## 5. Look and feel: *Mistwood*

Mistwood is **a calm wood at night**: moonlit, deep and still, with a lit window somewhere down the path. Standing at its edge should feel like the start of an unexplored world, full of quiet awe, and still like coming home. At first light (light mode) it is the same wood, sunlit and warm. It belongs to the same world as Cadence and Wisp. It is darker and deeper than both, and just as calm.

- **The family's language.** Same fonts (Outfit for display, Sora for text), rounding, spacing and layout language as Cadence and Wisp. Someone who knows those apps recognises Mistwood at once.
- **A painted wood, not a backdrop.** Layered depth, real light and shadow: moonlight, hearth glow, fog at three distances. Nothing is a flat fill. One accent, rowan berry, marks the primary action, focus and the berries in the logo, and nothing else. Each app's own colour shows up only where that app is named.
- **Anti-SaaS.** No boxed widgets, sterile tables, hard edges, generic shadows or corporate blue. No stock "secure login" imagery, no padlocks.
- **Soft is not vague.** Legible over the mist, at enlarged text, with visible focus. Colour and motion never carry meaning alone. Accessibility beats an effect.
- **Motion everywhere, quiet everywhere.** Everything that appears moves once into place, and the wood breathes: fog drifts, moss sways, fireflies wander, a window flickers. Every loop is slow (7 s or longer) and soft, and none moves anything you read. The form is usable before the scene finishes settling. Springs, interruptible, off on request. No confetti, no celebration on sign-in.

The design system is **Tori Design** (the `tori-design` skill). It is the source of truth for tokens, materials, typography and motion.

---

## 6. Privacy and trust

- Open source is accountability, not marketing.
- Secrets live in the platform's secret store, never in the repo, the page or the logs. Logs never hold an email or a user ID in the clear.
- Tokens are scoped to one app's backend, short-lived, and renewable only while the app stays connected.
- Mistwood asks providers (Google, GitHub) only for name, email and picture.

---

## 7. Never build

Ads · trackers · analytics · selling or sharing data · social features or public profiles · badges, streaks or "complete your profile" nags · locked "pro" features · artificial limits · marketing email · a third-party developer platform.

**These are betrayals. Mistwood is always free.**

An abuse ceiling is not an artificial limit. Rate limits on sign-in and codes exist to stop attacks, sit far above anything a person would reach, and say so plainly if they're ever met.

---

*You are not building a login wall. You are building a quiet door that lets people into the things they love, and then gets out of the way.*
