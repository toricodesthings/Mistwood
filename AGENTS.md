# Mistwood — Repo Rules for Agents

Mistwood is the one account shared by every app in the family (Cadence, Wisp, Mixlog, …). `developer-docs/MANIFESTO.md` holds the golden rules and must be followed. Read it before any breaking change or user-visible change (UI, copy, sign-in, consent, deletion). If a request conflicts with it, stop and name the rule.

## Layout

- One package, no monorepo. `src/`: the Preact account site at `accounts.mistwood.link`. `worker/`: the Cloudflare Worker in front of it (Neon Auth proxy, account deletion). `scripts/`: Neon setup, the sign-in check, and the one-way Cadence identity import (inserts into Neon's `neon_auth` tables with unchanged user IDs; the only code that writes them). `tests/`: Vitest. `public/`: static files served as-is.
- Identity lives in the Neon project `mistwood` (Managed Better Auth); its tables are Neon's, never ours. Mistwood stores no app data and has no database tables of its own.
- Skills live in `.agents/skills/`, each symlinked from `.claude/skills/`. Tori Design (`tori-design`, `tori-review`) is the `tori-design@toricodesthings` plugin, with `.agents/skills/` symlinks into `../Toris Design`; edit it only in that repo.
- Sibling repos `../Cadence` and `../Wisp` are read-only references. Never import from them; copy what you reuse and say where it came from in the commit.

## Design

- All UI follows Tori Design: load the `tori-design` skill before any UI, styling, copy or motion work.
- Performance means added latency in the sign-in flow, not bundle size (manifesto §4): no extra redirects, round trips or request waterfalls. The site is three views, so it has no router, state, UI-kit or CSS-framework library; plain CSS with Tori tokens.
- `useEffect` is essentially banned. Use derived values, event handlers, `key`, or refs. Allowed only for a browser subscription or a third-party imperative API; say why in a one-line comment.
- Fonts: Outfit (display) and Sora (text) via `@fontsource-variable`, bundled. No font or script from a third-party origin.

## Before planning, coding or fixing

- **Think first:** trace the flow and state your assumptions. Ask before writing the plan, not inside it.
- **Simplest thing:** skip it if unneeded (name skipped extras in one line), then existing code, platform feature, installed dependency, then minimum new code. Never add a dependency for a few lines. No wrapper, option, config or "for later" code.
- **Surgical:** every changed line traces to the request. List every place the change must reach (callers, tests, config) and finish all of them.
- **Verifiable:** for a bug, write a failing test in `tests/`, then fix the root cause. New non-trivial logic (branch, parser, security) gets one small test.
- **Never cut:** validation at trust boundaries, presence checks before destructive actions, security, accessibility.
- **Secrets:** never in the repo, logs or client bundle. Worker secrets via `wrangler secret`, local ones in `.dev.vars`; script secrets from the environment.
- **Comments:** default none; one line for a non-obvious why. A shortcut with a known limit: `shortcut: <the limit>, <when to upgrade>`.
- **Report:** end the reply with one or two lines: what you skipped or didn't check, and any risk the user must know.

## Versions and changelog

- The version lives only in `package.json`. A user-visible change gets one plain-language bullet (≤120 chars) under `## [Unreleased]` in `CHANGELOG.md`.

## AGENTS.md, README.md and `developer-docs/`

- `AGENTS.md` is for agents only and describes the code as it is now: fix lines your change makes wrong; edit, don't append. `README.md` is for humans; never read it for rules.
- `developer-docs/` is git-ignored but always present; read it by explicit path. It holds `MANIFESTO.md` and one plan per version at `developer-docs/X.Y.Z.md`. Every plan goes there, implementation-ready: decisions made, each step names files, symbols, the exact change and its test.
- Never link to `developer-docs/` from committed files.
