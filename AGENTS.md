# Mistwood — repo rules for agents

Shared account for the app family at `accounts.mistwood.link`: Preact UI (`src/`), Cloudflare Worker (`worker/`), Neon Managed Better Auth. Before breaking or user-visible changes, read the binding rules in `MANIFESTO.md`; stop and name any rule a request breaks.

## Where to go

| Task | Read first |
| --- | --- |
| Front-door UI, primitives, scene, CSS | `src/AGENTS.md` |
| Cloudflare Worker, Neon Auth proxy, Drizzle DB | `worker/AGENTS.md` |
| Plans, releasing, app registry (`APPS.md`) | `developer-docs/AGENTS.md` |

## Terms

- Family app = `MistwoodApp` / `APPS` (`src/apps.ts`) (_Avoid_: client, tenant, third-party app); `clientId` means a Neon OAuth ID.
- Mistwood account = `SessionUser` / `user.id` / `sub` (_Avoid_: customer, member, tenant). Lives in Neon `neon_auth.user`.
- Profile picture = `profilePicture` (`worker/db/schema.ts`), `user.image` (_Avoid_: avatar in copy, Worker, DB).
- Sign in = `/sign-in`, `SignIn` (_Avoid_: login, signup, register).
- Ways to sign in = `PROVIDERS`, `emailOtp` (_Avoid_: identity provider, social login).
- Allow = `/allow`, `oauth2.consent` (_Avoid_: authorize, grant, permission, or "consent" in copy).
- Disconnect = `disconnectApp` (`src/views/Account.tsx`), `revokeApps` (`worker/revoke.ts`) (_Avoid_: unlink or "revoke" in copy).
- Device = `DeviceSession` (`src/auth.ts`), `src/device.ts` (_Avoid_: session in copy).
- Erase vs. delete = apps `eraseApp` first, then `deleteAccount` (_Avoid_: deactivate, purge, close account).
- Wood, walk, door = `paint`, `arrive`, `.door` (_Avoid_: background, splash, modal, card).

## Principles

- **Zero-latency sign-in:** no extra redirects, round trips, or waterfalls (manifesto §4).
- **No app data:** our only table holds profile pictures, and an app's copy never writes back (manifesto §1–2).
- **Library docs:** look up unfamiliar APIs and errors in the Context7 MCP first, because training data goes stale; a vendor's own docs MCP (Neon, Cloudflare) beats it for that vendor's system.
- **Wireframes:** only when asked or the task is mainly design (a new screen); otherwise build one version, even if a pasted template asks for options.

## Gotchas

- **One writer to `neon_auth`:** `scripts/import-cadence.ts`; the Worker only calls the functions in `drizzle/`.
- **E2E sign-in:** `e2e_credentials.md` (root, git-ignored, agents may read it) holds the dev-only test account and how to sign in without an email code.
- **Sibling references:** `../Cadence` and `../Wisp` are read-only references for the family's shared look.

## Commands and gates

- Dev: `pnpm dev` (dev Neon branch); ship: push without a release, or `pnpm release` (`patch`, `minor`, `major`) as instructed, which pushes too; a push to `main` deploys (Workers Builds), so never deploy by hand; any build without `CLOUDFLARE_ENV` ships prod; DB: `pnpm db:generate`, `pnpm db:check`, `pnpm db:migrate`.
- Required gates: `pnpm typecheck`, `pnpm lint` (`oxlint && oxfmt --check && node tools/css-style.mjs --check && jscpd`), `pnpm test` (`vitest run`), and, from the `tori-repo` skill's `scripts/`, `node scan.mjs .` and `python3 -I links.py developer-docs --skip archive`.
- Version lives in `package.json`; release with `pnpm release` only when the user asks.

## Working rules

- **Autonomy:** decide, act, and report it as `Assumed: …`; needless questions tire people. Ask once, only before deploying, publishing, spending, messaging outsiders, loosening permissions or losing what git can't restore, or when no source settles product direction. One yes covers the job.
- **Smallest change:** reuse the repo, then the platform, then an installed dependency; write new code last, because one person maintains it. Never cut validation, error handling, security or accessibility.
- **Commits:** commit each concern alone; undo with `git revert` or a new commit. Never force-push or discard uncommitted work.
- **Proof:** prove each change works: a deterministic test where one gives a clear yes or no (reuse one, or add it in `<area>/tests/`, mirroring the source), else real-surface output. Trivial changes need none; a fresh reviewer judges design work.
- **Outside facts:** check library and platform behavior in the installed version's docs or source before coding on it, because training data is older than the lockfile.
- **Gates:** fix lint, `jscpd` and complexity failures by splitting or extracting code; limits only ever tighten.
- **Comments:** let types and contracts explain the code. Comment only an unchangeable external constraint, a legal header, or `shortcut: <limit>, <when to upgrade>`; encode internal rules in types, tests or lint.
- **Report:** end with one or two lines: what you assumed, skipped or couldn't check, and any user risk.

## Agent files and docs

- **Waterfall:** before editing a file, read every unloaded `AGENTS.md` from the root down to its folder, because not every agent loads them all.
- **Truth:** `AGENTS.md` describes the code now. Take rules from it, never from `README.md`; never link them. Edit a README only when asked or when your change makes a line wrong.
- **Pointers:** each `AGENTS.md` has a `CLAUDE.md` holding `@AGENTS.md`; below the root, also a `.agents/rules/` file.
- **Edits:** fix any `AGENTS.md` line your change makes wrong, in that change. History and plans go in `CHANGELOG.md` and `developer-docs/`.
- **Docs:** `developer-docs/` is committed except plans and logs (`updates/`, `archive/`, `trails/`): open by path, never link.

## Versions and changelog

- **Version:** lives in the file named under Commands and gates. Change or tag it only with the release command, when asked.
- **Changelog:** one plain bullet (≤ 120 chars) under `## [Unreleased]` in root `CHANGELOG.md` per user-visible change; none for internal work, and security fixes stay vague until shipped.
