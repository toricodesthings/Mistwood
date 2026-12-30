# worker/ — Cloudflare Worker, Neon Auth proxy, and Drizzle DB

Cloudflare Worker (`wrangler.jsonc`) in TypeScript proxying Neon Managed Better Auth and talking to Postgres (`DATABASE_URL`) via Drizzle (`worker/db/`, migrations in `drizzle/`).
Owns edge routing (`worker/index.ts`), `/api/auth/*` proxying (`worker/auth-proxy.ts`), sign-in return (`worker/return.ts`), deletion (`worker/delete.ts`), revocation (`worker/revoke.ts`), and profile pictures (`worker/picture.ts`).
Never touches `neon_auth` directly, stores app data, logs secrets/PII, follows Neon redirects, caches API responses (`NO_STORE`), or imports from `src/` beyond `src/apps.ts` and `src/consent.ts` (lint-enforced). Tests live in `tests/unit/worker/` and `tests/integration/worker/` (`tests/support/worker.ts`, `tests/fixtures/apps.ts`).

## Primitives and boundaries

- `db` (`worker/db/client.ts`) is the sole Drizzle/Neon driver primitive; DB driver packages are restricted outside `worker/db/` and `scripts/`.
- Shared HTTP, request-gate, and app-webhook primitives live in `worker/lib/` (`http.ts`, `gate.ts`, `app-webhook.ts`); route handlers compose them rather than importing each other sideways.
- `mistwood_worker` only executes two narrow `SECURITY DEFINER` functions: `public.revoke_oauth_tokens` (`drizzle/0001_revoke_oauth_tokens.sql`, disconnect) and `public.revoke_session_tokens` (`drizzle/0002_revoke_session_tokens.sql`, one device).
- The proxy forwards only `FORWARDED_PATHS` (`worker/auth-proxy.ts`): a new call in `src/auth.ts` must be added there. `DEV_MODE` (`env.dev` only) adds password sign-in and `http:` app webhooks.

## Gotchas

- `ACCOUNT_PATHS` (`worker/index.ts`) must match `run_worker_first` (`wrangler.jsonc`); `tests/unit/worker/index.test.ts` enforces parity.
- Workers lack Node `Buffer`: `profile_picture.webp` (`bytea`) is read back via `encode(..., 'base64')` and decoded with `atob` in `worker/picture.ts`.
- `stripQueryParam` in `worker/auth-proxy.ts` edits raw query strings instead of using `URLSearchParams.toString()`, because Neon's HMAC `sig` covers exact raw query encoding.
- `authUser` in `worker/db/schema.ts` is a stub anchoring the FK to `neon_auth.user` and stays excluded from migrations via `schemaFilter: ["public"]` in `drizzle.config.ts`.
