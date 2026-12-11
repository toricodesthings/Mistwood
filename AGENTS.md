# Mistwood — repo rules for agents

Shared account for the app family (Cadence, Wisp, Mixlog, …) at `accounts.mistwood.link` — Preact UI (`src/`) behind a Cloudflare Worker (`worker/`), backed by Neon Managed Better Auth. `developer-docs/MANIFESTO.md` holds binding golden rules; read it before breaking or user-visible changes, and stop to name the rule if a request conflicts.

## Where to go

| Task | Read first |
| --- | --- |
| Front-door UI, primitives, scene, CSS | `src/AGENTS.md` |
| Cloudflare Worker, Neon Auth proxy, Drizzle DB | `worker/AGENTS.md` |
| Plans, releasing, app registry (`APPS.md`) | `developer-docs/AGENTS.md` |
| Wireframes and design iterations | `developer-docs/design/AGENTS.md` |

## Terms

- Family app = `MistwoodApp` / `APPS` (`src/apps.ts`), `ConnectedApp` (_Avoid_: client, tenant, third-party app). Reserve `clientId` for Neon OAuth IDs.
- Mistwood account = `SessionUser` / `user.id` / `sub` (_Avoid_: customer, member, tenant). Lives in Neon `neon_auth.user`.
- Profile picture = `profilePicture` (`worker/db/schema.ts`), `user.image` (_Avoid_: avatar in copy, Worker, DB; `src/avatar.ts` still uses `avatar`).
- Sign in = `/sign-in`, `SignIn` (`src/views/SignIn.tsx`), `continueSignIn` (`worker/auth-proxy.ts`) (_Avoid_: login, signup, register).
- Ways to sign in = `PROVIDERS` (`google`, `github`), `linkSocial` / `unlinkAccount`, `emailOtp` (_Avoid_: identity provider, social login).
- Allow = `/allow`, `Allow` (`src/views/Allow.tsx`), `oauth2.consent` (_Avoid_: authorize, grant, permission, or "consent" in copy).
- Disconnect = `disconnectApp` (`src/views/Account.tsx`), `revokeApps` (`worker/revoke.ts`) (_Avoid_: unlink or "revoke" in copy).
- Device = `DeviceSession` (`src/auth.ts`), `src/device.ts` (_Avoid_: session in copy).
- Erase vs. delete = `eraseApp` (apps erase first) → `deleteAccount` (`worker/delete.ts`) (_Avoid_: deactivate, purge, close account).
- Wood, walk, door = `paint` (`src/wood.ts`), `walk` (`src/walk.ts`), `.door` glass surface (_Avoid_: background, splash, modal, card).

## Principles

- **Zero-latency sign-in:** no extra redirects, round trips, or waterfalls; keep `/sign-in` and `/allow` outside `preact-iso` (manifesto §4).
- **No app data:** identity lives in Neon `mistwood` (`neon_auth` is Neon's); our only table holds profile pictures, and an app's copy never writes back (manifesto §1–2).
- **First-party assets only:** bundle Outfit and Sora via `@fontsource-variable`; never load third-party fonts or scripts.

## Gotchas

- **One writer to `neon_auth`:** `scripts/import-cadence.ts` (`node --experimental-strip-types`, pure core in `scripts/import-plan.ts`) is the only writer to `neon_auth`; the Worker only calls `revoke_oauth_tokens` (`drizzle/0001_revoke_oauth_tokens.sql`).
- **Sibling references:** `../Cadence` and `../Wisp` are read-only references.

## Commands and gates

- Dev: `pnpm dev` (Vite + Worker); deploy: `pnpm deploy` (`vite build && wrangler deploy`); DB: `pnpm db:generate`, `pnpm db:check`, `pnpm db:migrate`.
- Required gates: `pnpm typecheck`, `pnpm lint` (`oxlint && oxfmt --check && jscpd`), `pnpm test` (`vitest run`).
- Version lives in `package.json`; release with `pnpm release` only when the user asks.

## Before planning, coding or fixing

- **Think first:** trace flow and state assumptions; ask only if blocked before planning, and record non-blocking assumptions as `Assumed: …`, never open questions.
- **Simplest thing:** order `skip (name extras) → existing → platform → dep → minimal code`; add no dep for a few lines or speculative wrappers/configs; delete over add; keep existing layers.
- **Surgical:** trace every change (tests, changelog, `AGENTS.md`) to the request; update all callers, fixtures, configs, exports; preserve validation and error handling.
- **Commits:** commit per concern as you work (fix, feature, refactor, docs separate; note if tangled). Undo via `git revert` or new commit, never amend/reset/rebase/force-push; push after review.
- **Verifiable:** on bugs, grep callers, write failing test first, fix shared root cause. Test non-trivial logic in `<area>/tests/` mirroring source, never beside it.
- **Never cut:** trust-boundary validation, data-loss error handling, security, accessibility.
- **Build once:** one primitive per shared look or behaviour; components compose it. Add a prop rather than copy, restyle, rebuild or import headless bases outside `primitives/`.
- **One job:** max two goals per function (`complexity ≤ 10`, `depth ≤ 3`, `params ≤ 7`); split by goal, never raise limits or disable lint.
- **Deterministic first:** put checkable rules in lint or failing-fixture tests (`AGENTS.md` holds the rest). Keep `jscpd` ≤ 0.7% via extraction, never raising threshold; gates outrank review.
- **Comments:** omit by default; one line only for non-obvious *why*, never restating code, history or rules. Mark shortcuts `shortcut: <limit>, <when to upgrade>`.
- **Report:** end with 1–2 lines: skipped/unchecked items and user risks.

## Agent files and docs

- **Skills:** load `tori-repo` before structural, function, primitive, lint or doc moves; `tori-agents-writing` before writing or editing agent files, docs, READMEs, skills, plans, PRs or prompts; `tori-design` before UI edits. Run `tori-design-review` and `tori-repo-review` only when asked.
- **Truth vs humans:** `AGENTS.md` is agent truth; `README.md` is for humans. Skip reading READMEs, keep them unlinked, and edit them only when asked or when lines turn wrong.
- **Pointers:** place `CLAUDE.md` (`@AGENTS.md`) beside every `AGENTS.md`; keep content in `AGENTS.md`.
- **Waterfall:** read root-to-target `AGENTS.md`. State current code only (edit in place, zero history/plans); keep each fact once in its nearest `AGENTS.md`.
- **Private docs:** `developer-docs/` (git-ignored, never committed) holds all docs. Open `developer-docs/AGENTS.md` by explicit path (search skips it), cite paths in backticks only (never links), and keep docs out of other folders.

## Versions and changelog

- **Version:** keep in the one file under Commands and gates; never copy it, and update or tag only via the release command when asked.
- **Changelog:** one plain bullet (≤ 120 chars) under `## [Unreleased]` in root `CHANGELOG.md` per user-visible change (internal work gets none; word security fixes vaguely until shipped).
