<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="./src/assets/mistwood-logo-light.svg" />
    <img src="./src/assets/mistwood-logo.svg" alt="Mistwood logo" width="96" />
  </picture>
</p>

<h1 align="center">Mistwood</h1>

<p align="center"><strong>One account for every little app in the wood.</strong></p>
<p align="center">It knows who you are, and nothing else.</p>

<p align="center">
  <a href="https://accounts.mistwood.link">Open your account</a> ·
  <a href="./CHANGELOG.md">See what's new</a> ·
  <a href="https://accounts.mistwood.link/privacy">Privacy</a> ·
  <a href="https://accounts.mistwood.link/terms">Terms</a>
</p>

Mistwood is the shared account front door for a small family of free apps, starting with [Cadence](https://cadenceapp.cloud). You visit for a few seconds to sign in, allow an app, or tidy your account, then step straight into the app you came for.

> [!NOTE]
> Mistwood is free and open to first-party apps in the family only. The [changelog](./CHANGELOG.md) is the source of truth for shipped changes, and the [Privacy page](https://accounts.mistwood.link/privacy) lists everything Mistwood keeps.

## Find your way

[What you can do](#what-you-can-do) · [Built for trust](#built-for-trust) · [Run it locally](#run-it-locally) · [How it's built](#how-its-built) · [Contribute](#contribute)

## What you can do

| A place for... | What you can do |
| --- | --- |
| **Sign in** | Open your account with Google, GitHub, or a one-time code sent to your email. No passwords to remember or reset. |
| **Allow** | See which app is asking and what it will receive, then approve it in one tap. Returning visits redirect straight back to your app. |
| **Profile** | Update your name and crop a profile picture saved as a small WebP. Your picture travels to connected apps, and each app can keep its own copy. |
| **Ways to sign in** | Link or remove Google and GitHub alongside your email address so any of them opens the same Mistwood account. |
| **Devices** | Review every browser and device where your account is signed in, and sign out any of them in one tap. |
| **Connected apps** | See every app you have allowed, try listed family apps like Cadence, or disconnect an app at any time. |
| **Delete account** | Confirm with a fresh email code to leave cleanly. Every connected app erases your data first, then Mistwood forgets you. |

> **"Mistwood is a front door, not a place to stay."**

Mistwood opens onto a calm wood at night, or at first light in light mode. On phones, a bottom dock keeps **Profile**, **Sign-in**, **Devices**, **Apps**, and **More** within reach; on larger screens, a sidebar stays beside the page.

## Built for trust

Mistwood holds only what sign-in needs and keeps every boundary visible on your account page:

- **Identity only.** Mistwood stores your name, email address, profile picture, ways to sign in, devices, and connected apps. Each app keeps its own data, and Mistwood never stores, reads, or joins it.
- **No third-party origins.** The `Outfit` and `Sora` fonts are bundled directly. Mistwood loads no third-party scripts, analytics, or ads, and sends only sign-in codes by email.
- **Apps are equals.** Every connected app receives tokens scoped to its own backend only. No app gets a master key or access to another app's data.
- **Zero extra round trips.** When you are already signed in and an app sends you to Mistwood, the Worker continues the flow on the server and redirects straight back without loading a page.

<details>
<summary><strong>What changed recently?</strong></summary>

Recent releases added profile picture cropping, a light and dark theme switch, an in-app **About** page powered by the changelog, Cadence listed in **Connected apps**, and cleaner token cleanup when disconnecting an app or signing out. Read the [full changelog](./CHANGELOG.md) for every release.

</details>

## Run it locally

**Requirements:** Node.js 26.13.1 or newer and pnpm via Corepack. Running the Worker locally also requires secrets in `.dev.vars` for Neon Managed Better Auth, Postgres (`DATABASE_URL`), and app erase webhooks; see [`wrangler.jsonc`](./wrangler.jsonc) for the Worker bindings.

```bash
corepack enable
pnpm install
pnpm dev
```

`pnpm dev` starts the Preact frontend and Cloudflare Worker together through Vite.

<details>
<summary><strong>Other commands</strong></summary>

```bash
pnpm typecheck          # Check TypeScript types
pnpm lint               # Run oxlint, oxfmt check, and jscpd
pnpm format             # Format files with oxfmt
pnpm test               # Run unit and integration tests
pnpm build              # Build the client and Worker bundle
pnpm deploy             # Build and deploy to Cloudflare Workers

pnpm db:generate        # Generate Drizzle SQL migrations
pnpm db:check           # Check Drizzle migration consistency
pnpm db:migrate         # Apply pending database migrations
```

</details>

## How it's built

Mistwood pairs a Preact 11 and plain CSS frontend with a Cloudflare Worker, backed by Neon Managed Better Auth and Postgres through Drizzle ORM. The `/sign-in` and `/allow` views mount outside the client router to keep sign-in fast, while the Worker proxies `/api/auth/*`, serves profile pictures, and coordinates app-first disconnection and account deletion.

| Area | What lives here |
| --- | --- |
| `src/` | Preact UI, account views, reusable primitives, plain CSS, and the painted wood scene |
| `worker/` | Cloudflare Worker routing, Neon Auth proxy, Drizzle database client, revocation, and deletion |
| `drizzle/` | SQL migrations for the profile picture table and token revocation function |
| `public/` | Static headers, early theme script, the public logo, and the favicons |
| `tests/` | Unit and integration tests mirroring `src/` and `worker/` |
| `scripts/` | One-off account import tooling |

## Contribute

Issues and pull requests are welcome. Run `pnpm typecheck`, `pnpm lint`, and `pnpm test` before opening a pull request, and add a short line under `## [Unreleased]` in [CHANGELOG.md](./CHANGELOG.md) for user-visible changes. You can [open an issue](https://github.com/toricodesthings/Mistwood/issues) to report a bug or discuss an idea.

<p align="center"><em>A quiet door into the things you love.</em></p>
