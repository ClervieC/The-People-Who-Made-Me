#!/usr/bin/env bash
# Applies new files from supabase/migrations, each once and in a transaction.
set -euo pipefail
cd "$(dirname "$0")"
psql_as() { docker compose exec -T db psql -v ON_ERROR_STOP=1 -qAt -U "$1" -d postgres "${@:2}"; }

echo "Waiting for login and storage services…"
for _ in $(seq 60); do
  [ "$(psql_as supabase_admin -c "select to_regclass('auth.users') is not null and to_regclass('storage.buckets') is not null and exists (select 1 from information_schema.columns where table_schema='storage' and table_name='buckets' and column_name='allowed_mime_types')" 2>/dev/null)" = t ] && ready=1 && break
  sleep 1
done
[ "${ready:-}" ] || { echo "The services did not start. See: docker compose logs auth storage"; exit 1; }

psql_as supabase_admin -c "grant references on auth.users to postgres; create schema if not exists deploy; create table if not exists deploy.migrations (name text primary key, applied_at timestamptz default now());"
for file in ../supabase/migrations/*.sql; do
  name=$(basename "$file")
  [ "$(psql_as supabase_admin -c "select 1 from deploy.migrations where name = '$name'")" = 1 ] && continue
  echo "Applying $name"
  psql_as postgres --single-transaction -f - < "$file"
  psql_as supabase_admin -c "insert into deploy.migrations (name) values ('$name')"
done
echo "Database is up to date."
