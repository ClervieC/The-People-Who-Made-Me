#!/usr/bin/env bash
# Run on the server, in a freshly deployed stack that has no contributions yet.
# Copy server.env to deploy/.env before the first ./deploy.sh.
# Usage: ./restore.sh database.dump photos.tar.gz
set -euo pipefail
dump=$(realpath "${1:?Usage: $0 database.dump photos.tar.gz}"); photos=$(realpath "${2:?missing photos.tar.gz}")
cd "$(dirname "$0")"
psql_admin() { docker compose exec -T db psql -v ON_ERROR_STOP=1 -qAt -U supabase_admin -d postgres "$@"; }
[ "$(psql_admin -c 'select count(*) from public.contributions')" = 0 ] || { echo "This stack already holds contributions. Nothing was changed."; exit 1; }
psql_admin -c "set session_replication_role = replica; delete from public.settings; delete from public.vault; delete from public.participants; delete from public.admin_users; delete from auth.identities; delete from auth.users; delete from storage.objects; delete from storage.buckets;"
docker compose exec -T db pg_restore --data-only --disable-triggers --exit-on-error --single-transaction -U supabase_admin -d postgres < "$dump"
docker compose exec -T storage tar -C /var/lib/storage -xzf - < "$photos"
echo "Restored $(psql_admin -c 'select count(*) from public.contributions') contributions and $(psql_admin -c 'select count(*) from public.photos') photographs."
