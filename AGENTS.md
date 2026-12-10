# Mistwood — repo rules for agents

Shared account for the app family (Cadence, Wisp, Mixlog, …) — Preact site (`src/`) behind a Cloudflare Worker (`worker/`), backed by Neon Managed Better Auth. `developer-docs/MANIFESTO.md` holds the golden rules; read it before any breaking or user-visible change, and stop if a request conflicts with it.

## Where to go

| Task | Read first |
| --- | --- |
| Plans, releasing, app registry (`APPS.md`) | `developer-docs/AGENTS.md` |
| Wireframes and design iterations | `developer-docs/design/AGENTS.md` |

## Principles

- **Tori Design:** load `tori-design` before UI, styling, copy, or motion work.
- **Zero-latency sign-in:** no extra redirects, round trips, or waterfalls (manifesto §4). Account pages route with `preact-iso`; `/sign-in` and `/allow` stay outside it; still no state or CSS library — plain CSS with Tori tokens. Interactive widgets are Radix primitives skinned in `src/ui/primitives/` (see its `AGENTS.md`); shared components in `src/ui/` compose them.
- **`useEffect` is banned** except for a browser subscription or third-party imperative API (one-line why comment); use derived values, event handlers, `key`, or refs.
- **Fonts & origins:** bundle Outfit (display) and Sora (text) via `@fontsource-variable`; no third-party fonts or scripts.
- **No app data:** identity lives in Neon `mistwood` (`neon_auth` is Neon's). Our only table holds profile pictures, nothing else (manifesto §1–2); every connected app receives the picture, and an app's own copy never writes back.

## Gotchas

- **Layout:** `src/` is `accounts.mistwood.link`; `worker/` proxies Neon Auth and handles deletion, app revocation and profile pictures (`DATABASE_URL`; Drizzle schema in `worker/db/`, migrations in `drizzle/` via `pnpm db:*`); `scripts/` holds Neon setup, sign-in check, and the one-way Cadence import (only writer to `neon_auth`; the worker only calls `revoke_oauth_tokens`, a narrow definer function in `drizzle/`).
- **Scene & design:** the scene is `src/wood.ts` (with account props in `src/world.ts` and the post-sign-in walk in `src/walk.ts`), painted into `index.html` at build by the `wood` hook in `vite.config.ts`; design work starts in `developer-docs/design/` (see its `AGENTS.md`).
- **Secrets:** never in repo, logs, or client bundle; use `wrangler secret`, `.dev.vars`, or env vars.
- **Skills & siblings:** `tori-design`, `tori-review`, `tori-repo` symlink to `../Toris Design`. `../Cadence` and `../Wisp` are read-only references.

## Commands and gates

- `pnpm dev`: Vite + Worker dev; `pnpm deploy`: `vite build && wrangler deploy`.
- Gates: `pnpm typecheck`, `pnpm lint` (`oxlint && oxfmt --check`), `pnpm test` (`vitest run`).

## Before planning, coding or fixing

- **Think first:** trace the flow and state your assumptions. Ask before writing the plan, not inside it.
- **Simplest thing:** reuse what exists and add nothing speculative. Order: skip it if unneeded (name skipped extras in one line), existing code, platform feature, installed dependency, then minimum new code. Never add a dependency for a few lines. No wrapper, option, config or "for later" code; deletion beats addition; keep the existing layers and conventions.
- **Surgical:** every changed line traces to the request. Tests, the CHANGELOG bullet and stale `AGENTS.md` lines count as part of it. List every place the change must reach (callers, tests, fixtures, config, exports) and finish all of them. Code you move or merge keeps its error handling and validation.
- **Verifiable:** for a bug, grep every caller of the function you touch, write a failing test, then fix the root cause once in the shared code. New non-trivial logic (branch, loop, parser, security) gets one small test. Tests live in the area's `tests/`, mirroring its source tree, never beside source.
- **Never cut:** validation at trust boundaries, error handling that prevents data loss, security, accessibility.
- **Deterministic first:** a convention a script can check becomes a lint rule or a test with a failing fixture, never a new `AGENTS.md` line. Typecheck, lint and tests outrank your own review.
- **Comments:** default is none. Write one only for a non-obvious why the code can't show (hidden constraint, workaround, surprising invariant), one line. Never restate the code, narrate history or put rules in comments. A shortcut with a known limit is the exception: `shortcut: <the limit>, <when to upgrade>`.
- **Report:** end the reply with one or two lines: what you skipped or didn't check, and any risk the user must know.

## Agent files and docs

- `AGENTS.md` is the source of truth and is for agents only. `README.md` is for humans only. Never read a README for context, never link one from the other, and edit a README only when the user asks or your change makes a line in it wrong.
- Every `AGENTS.md` has a `CLAUDE.md` beside it holding `@AGENTS.md`. Content goes in `AGENTS.md`, never the pointer.
- Read every `AGENTS.md` from the root down to the files you touch. Each describes the code as it is now: fix any line your change makes wrong; edit, don't append; no history or plans. One fact, one home: the nearest `AGENTS.md` to the code it describes.
- `developer-docs/` is private (git-ignored) and holds every doc: manifesto, plans, design, map. Start at `developer-docs/AGENTS.md` and read it by explicit path, since search tools skip it. Never commit it, never write docs anywhere else, and name its paths in backticks only, never as links.

## Versions and changelog

- The version lives only in root `package.json`. Never type it elsewhere, and never bump or tag by hand. Run `pnpm release` only when the user asks.
- A user-visible change gets one plain-language bullet (≤120 chars) under `## [Unreleased]` in root `CHANGELOG.md`. Internal-only work gets none. Word security fixes vaguely until they ship.
