# Joining Mistwood

The contract every app in the family follows. Mistwood is the identity provider; an app keeps its own data and never stores identities. Read `../MANIFESTO.md` §1–2 first.

## Environments

An app environment trusts exactly one Mistwood issuer, never both.

| App environment | Mistwood branch | Issuer (`iss`) |
|---|---|---|
| production | `production` | `https://ep-bold-hat-behq8bra.neonauth.c-9.us-east-2.aws.neon.tech/accounts/auth` |
| dev | `dev` | `https://ep-bold-unit-beztisnz.neonauth.c-9.us-east-2.aws.neon.tech/accounts/auth` |

Discovery: `<issuer>/.well-known/openid-configuration`. Client IDs and resources differ between branches; keep both in `src/apps.ts`.

## How to join

1. **Add a resource** (your backend's own URL, such as `https://api.example.app`) on each branch: add it to the `--resources` lists in `scripts/neon-setup.sh` and re-run it. Use the same identifier on both branches; `iss` tells them apart.
2. **Create a client** per branch. Never `--skip-consent`: every app is a guest with the same rights and is allowed once (manifesto §1, law 2).
   - Server-side web: `--type confidential`, an `https` redirect on the app's backend. The secret is shown once; store it as a backend secret, never in a repo or bundle.
   - Desktop or native: `--type public`, PKCE S256. `production` refuses loopback redirects (localhost access is off), so register an `https` redirect on the app's backend that answers `302` to the app's loopback port. Carry the port inside `state` and allow only the app's fixed ports. A desktop app without a backend sets `loopbackPorts` in `src/apps.ts` and registers `https://accounts.mistwood.link/api/return/<id>` (and `http://localhost:5173/api/return/<id>` on `dev`).
   - A client with an `http` loopback redirect (`dev` only) must be `native`. Neon creates every client as `web`, which refuses it with "Redirect URI must use HTTPS", and its API can't set the type. Set it on the `dev` branch: `UPDATE neon_auth."oauthClient" SET "applicationType" = 'native' WHERE "clientId" = '<id>';`
   - Always `--resources <your resource>`.
3. **Add an `APPS` entry** in `src/apps.ts`: `{ id, name, clientIds: [prod, dev], resource }` plus `eraseUrl` only for apps that keep data on a server. Unknown clients are refused on the allow screen. Optional `listed: true` keeps the app on Connected apps before it is connected, and `tryUrl` (the app's own sign-in start) gives it a "Try" button there.
4. **Add the erase secret** to Mistwood's Worker: `wrangler secret put ERASE_SECRET_<ID>` (id uppercased).

## What a backend must verify

- `iss` equals its environment's issuer **exactly**.
- `aud` contains the app's **own** resource. A token for another app must fail.
- Signature: EdDSA, keys from `<issuer>/.well-known/jwks.json` (cache them; verify locally, no call per request).
- `exp` in the future. Access tokens last 1 hour; refresh tokens last 30 days and rotate.
- Always send `resource` on both the authorize and token requests, or the access token comes back opaque.
- `sub` is the stable user ID. Key the app's data by it.
- Neither the access token nor the ID token carries `name` or `email`. Call `<issuer>/oauth2/userinfo` with the access token when you need them (with `openid`, `aud` also lists that endpoint, so check membership, not equality).

Scopes are fixed: `openid profile email offline_access`.

## Refreshing

Refresh tokens rotate on every use, and Mistwood has no reuse window. Two refreshes with the same token at once revoke **all** of that person's refresh tokens for the client, which signs them out. Each client must refresh one at a time: a browser holds a Web Lock (`navigator.locks`) around the refresh, and a backend that refreshes for a browser keeps the current access token and refreshes only when it's within 2 minutes of expiry.

## The erase endpoint

Deleting an account calls every `APPS` entry with an `eraseUrl`, connected or not, before Mistwood forgets the person.

- `POST <eraseUrl>` with `Authorization: Bearer <secret>` and body `{ "sub": "<user id>" }`.
- Idempotent. Answer `2xx` even when there's nothing to erase. Anything else, or no answer in 10 s, makes the deletion fail and be retried by the person.
- Erase everything keyed by `sub`, including backups you control or a schedule for them.

## Checking the flow

`node --experimental-strip-types scripts/try-sign-in.ts` runs the whole flow as the "Mistwood check" client against `dev` (run `pnpm dev` first) and prints `iss`, `aud`, `sub`, `scope` and `exp`, then refreshes once.
