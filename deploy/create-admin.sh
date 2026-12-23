#!/usr/bin/env bash
# Creates the administrator, or resets their password. Run it on the server.
set -euo pipefail
cd "$(dirname "$0")"
set -a; . ./.env; set +a
EMAIL=${ADMIN_EMAIL:-}; PASSWORD=${ADMIN_PASSWORD:-}
[ -n "$EMAIL" ] || read -rp "Email: " EMAIL
[ -n "$PASSWORD" ] || { read -rsp "Password (12 characters or more): " PASSWORD; echo; }
[ ${#PASSWORD} -ge 12 ] || { echo "Please use at least 12 characters."; exit 1; }
EMAIL=$(printf %s "$EMAIL" | tr '[:upper:]' '[:lower:]')
[[ "$EMAIL" =~ ^[a-z0-9._%+-]+@[a-z0-9.-]+$ ]] || { echo "This email doesn't look right."; exit 1; }

sql() { docker compose exec -T db psql -v ON_ERROR_STOP=1 -qAt -U postgres -d postgres -c "$1"; }
id=$(sql "select id from auth.users where email = '$EMAIL'")
json=$(EMAIL="$EMAIL" PASSWORD="$PASSWORD" python3 -c 'import json,os; print(json.dumps({"email":os.environ["EMAIL"],"password":os.environ["PASSWORD"],"email_confirm":True}))')
base="http://127.0.0.1:${GATEWAY_PORT:-58321}/auth/v1/admin/users"
printf %s "$json" | curl -fsS -o /dev/null -X "$([ -n "$id" ] && echo PUT || echo POST)" "$base${id:+/$id}" \
  -H "Authorization: Bearer $SUPABASE_SECRET_KEY" -H "Content-Type: application/json" --data-binary @-
sql "insert into public.admin_users (user_id) select id from auth.users where email = '$EMAIL' on conflict do nothing"
echo "Done. Sign in at $APP_URL/admin"
