# Mistwood — repo rules for agents

Shared account for the app family (Cadence, Wisp, Mixlog, …) at `accounts.mistwood.link`: a Preact UI (`src/`) behind a Cloudflare Worker (`worker/`), backed by Neon Managed Better Auth. `developer-docs/MANIFESTO.md` holds binding golden rules; read it before breaking or user-visible changes, and stop to name the rule if a request conflicts.

## Where to go

| Task | Read first |
| --- | --- |
| Front-door UI, primitives, scene, CSS | `src/AGENTS.md` |
| Cloudflare Worker, Neon Auth proxy, Drizzle DB | `worker/AGENTS.md` |
| Plans, releasing, app registry (`APPS.md`) | `developer-docs/AGENTS.md` |

## Terms

- Family app = `MistwoodApp` / `APPS` (`src/apps.ts`), `ConnectedApp` (_Avoid_: client, tenant, third-party app). Reserve `clientId` for Neon OAuth IDs.
- Mistwood account = `SessionUser` / `user.id` / `sub` (_Avoid_: customer, member, tenant). Lives in Neon `neon_auth.user`.
- Profile picture = `profilePicture` (`worker/db/schema.ts`), `user.image` (_Avoid_: avatar in copy, Worker, DB).
- Sign in = `/sign-in`, `SignIn` (`src/views/SignIn.tsx`), `continueSignIn` (`worker/auth-proxy.ts`) (_Avoid_: login, signup, register).
- Ways to sign in = `PROVIDERS` (`google`, `github`), `linkSocial` / `unlinkAccount`, `emailOtp` (_Avoid_: identity provider, social login).
- Allow = `/allow`, `Allow` (`src/views/Allow.tsx`), `oauth2.consent` (_Avoid_: authorize, grant, permission, or "consent" in copy).
- Disconnect = `disconnectApp` (`src/views/Account.tsx`), `revokeApps` (`worker/revoke.ts`) (_Avoid_: unlink or "revoke" in copy).
- Device = `DeviceSession` (`src/auth.ts`), `src/device.ts` (_Avoid_: session in copy).
- Erase vs. delete = `eraseApp` (apps erase first) → `deleteAccount` (`worker/delete.ts`) (_Avoid_: deactivate, purge, close account).
- Wood, walk, door = `paint` (`src/wood.ts`), `arrive` (`src/walk.ts`), `.door` glass surface (_Avoid_: background, splash, modal, card).

## Principles

- **Zero-latency sign-in:** no extra redirects, round trips, or waterfalls (manifesto §4).
- **No app data:** identity lives in Neon `mistwood` (`neon_auth` is Neon's); our only table holds profile pictures, and an app's copy never writes back (manifesto §1–2).
- **First-party assets only:** bundle Outfit and Sora via `@fontsource-variable`; never load third-party fonts or scripts.

## Gotchas

- **One writer to `neon_auth`:** `scripts/import-cadence.ts` (`node --experimental-strip-types`, pure core in `scripts/import-plan.ts`) is the only writer to `neon_auth`; the Worker only calls `revoke_oauth_tokens` (`drizzle/0001_revoke_oauth_tokens.sql`).
- **E2E sign-in:** `e2e_credentials.md` (root, git-ignored, agents may read it) holds the dev-only test account and how to sign in without an email code.
- **Sibling references:** `../Cadence` and `../Wisp` are read-only, because their code is the reference for the family's shared look; `.claude/settings.json` denies edits there.

## Commands and gates

- Dev: `pnpm dev` (`CLOUDFLARE_ENV=dev vite`, `env.dev` → dev Neon branch); deploy: `pnpm run deploy` or push (Workers Builds); top-level `wrangler.jsonc` is prod, so any build without `CLOUDFLARE_ENV` ships prod; DB: `pnpm db:generate`, `pnpm db:check`, `pnpm db:migrate`.
- Required gates: `pnpm typecheck`, `pnpm lint` (`oxlint && oxfmt --check && jscpd`), `pnpm test` (`vitest run`), and, from the `tori-repo` skill's `scripts/`, `node scan.mjs .` and `python3 -I links.py developer-docs --skip archive`.
- Version lives in `package.json`; release with `pnpm release` only when the user asks.

## Working rules

- **Autonomy:** decide, act, and report it as `Assumed: …`; needless questions tire people. Ask once, only before deploying, publishing, spending, messaging outsiders, loosening permissions or losing what git can't restore, or when no source settles product direction. One yes covers the job.
- **Smallest change:** reuse what the repo has, then the platform, then an installed dependency, and write new code last, because every added dependency or wrapper is maintained alone. Keep validation, error handling, security and accessibility while cutting.
- **Documentation:** use the globally installed Context7 MCP first for up-to-date docs when unfamiliar or debugging — except when the system being changed has its own MCP docs tool (e.g., Neon's docs, Cloudflare's docs), which takes priority over Context7.
- **Commits:** commit each concern on its own as you go, and undo with `git revert` or a new commit, so history stays a true record. `.claude/settings.json` denies force-push and discarding uncommitted work.
- **Proof:** prove each change works before calling it done: a deterministic test where one gives a clear yes or no (reuse or add one in `<area>/tests/`, mirroring the source), else real-surface output. Trivial changes need none; a fresh reviewer judges design work.
- **Outside facts:** check library and platform behavior in the installed version's docs or source before coding on it, because training data is older than the lockfile.
- **Gates:** fix a lint, `jscpd` or complexity failure by splitting or extracting code; thresholds only ever go down.
- **Comments:** the best comment is the code's contract and types; comment only an unchangeable external constraint, legal header, or `shortcut: <limit>, <when to upgrade>`, and encode internal rules in types, tests, or lint.
- **Report:** end with one or two lines on what you skipped or couldn't check, and any risk to the user.

## Agent files and docs

- **Waterfall:** before editing a file, read every `AGENTS.md` from the root down to its folder. Claude Code loads them itself; other agents only load the ones above where they started.
- **Truth:** `AGENTS.md` describes the code as it is now; `README.md` is for people and may lag, so take rules from `AGENTS.md` and never link the two. Edit a README only when asked or when your change makes a line wrong.
- **Pointers:** each `AGENTS.md` has a `CLAUDE.md` beside it holding `@AGENTS.md`, so every agent reads the same file.
- **Edits:** when a change makes an `AGENTS.md` line wrong, fix that line in the same change. History and plans go in `CHANGELOG.md` and `developer-docs/`.
- **Private docs:** `developer-docs/` is git-ignored, so search skips it. Open `developer-docs/AGENTS.md` by path, and cite its files in backticks, never as links, because those links break for everyone else.

## Versions and changelog

- **Version:** lives in the one file named under Commands and gates. Change it or tag only through the release command, and only when the user asks.
- **Changelog:** one plain bullet (≤ 120 chars) under `## [Unreleased]` in root `CHANGELOG.md` per user-visible change. Internal work gets none, and security fixes stay vague until shipped.
