# Mistwood

Shared account front door (`accounts.mistwood.link`) for the Mistwood app family (Cadence, Wisp, Mixlog).

Built with Preact and plain CSS behind a Cloudflare Worker, backed by Neon Managed Better Auth and Postgres (Drizzle ORM).

## Local development

```sh
pnpm install
pnpm dev
```

Copy secrets into `.dev.vars` before starting the Worker locally.

## Checks and deploy

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm deploy
```
