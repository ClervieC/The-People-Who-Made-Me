#!/usr/bin/env bash
# Creates deploy/.env with fresh random secrets. Never overwrites an existing one.
# Usage: ./setup-env.sh https://your-address
set -euo pipefail
cd "$(dirname "$0")"
[ -f .env ] && { echo "deploy/.env already exists; left unchanged."; exit 0; }
[ -n "${1:-}" ] || { echo "Usage: $0 https://your-address"; exit 1; }

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
JWT_SECRET=$(openssl rand -hex 32)
jwt() { # role
  local head body
  head=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url)
  body=$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$1" "$(date +%s)" "$(($(date +%s) + 315360000))" | b64url)
  printf '%s.%s.%s' "$head" "$body" "$(printf '%s.%s' "$head" "$body" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64url)"
}
umask 077
cat > .env <<ENV
APP_URL=${1%/}
POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$JWT_SECRET
SUPABASE_PUBLISHABLE_KEY=$(jwt anon)
SUPABASE_SECRET_KEY=$(jwt service_role)
SESSION_SECRET=$(openssl rand -hex 32)
CRON_SECRET=$(openssl rand -hex 24)

# Fill these in yourself, then run ./deploy.sh again. Use \n between address lines.
POSTAL_ADDRESS=
RESEND_API_KEY=
EMAIL_FROM=
EMAIL_REPLY_TO=
ENV
echo "Created deploy/.env"
