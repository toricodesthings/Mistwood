#!/usr/bin/env bash
# Applies Mistwood's non-secret Neon Auth settings. Safe to re-run: every command sets a value, none appends.
# Usage: scripts/neon-setup.sh <project-id> <branch-id> <production|dev>   (needs `neon login`)
set -euo pipefail

project="${1:?project id}"
branch="${2:?branch id}"
env="${3:?production|dev}"
neon=(pnpm dlx neonctl@9.26.0 neon-auth --project-id "$project" --branch "$branch")

# Email codes stop working when email+password is off, so it stays on; the organization plugin is unused.
password=(config email-password update --enabled --email-verification-method otp --revoke-sessions-on-password-reset)

"${neon[@]}" config organization update --enabled false

domain=https://accounts.mistwood.link
"${neon[@]}" domain list | grep -qxF "$domain" || "${neon[@]}" domain add "$domain"

if [[ "$env" == "production" ]]; then
	# Verification required: a password someone set for your email never works, and your first code sign-in drops it.
	"${neon[@]}" "${password[@]}" --require-email-verification
	"${neon[@]}" domain allow-localhost disable
	"${neon[@]}" config oauth-server update --enabled \
		--login-page "$domain/sign-in" \
		--consent-page "$domain/allow" \
		--no-mcp --resources https://api.cadenceapp.cloud https://wisp.mistwood.link
else
	# Unverified passwords stay usable here for end-to-end tests.
	"${neon[@]}" "${password[@]}"
	"${neon[@]}" domain allow-localhost enable
	"${neon[@]}" config oauth-server update --enabled \
		--login-page http://localhost:5173/sign-in \
		--consent-page http://localhost:5173/allow \
		--no-mcp --resources https://check.mistwood.app https://api.cadenceapp.cloud https://wisp.mistwood.link
fi
