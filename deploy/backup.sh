#!/usr/bin/env bash
# Run on your own computer. Saves a copy of everything; the contents stay encrypted.
# Usage: deploy/backup.sh user@server [folder-on-server] [destination]
set -euo pipefail
host=${1:?Usage: $0 user@server [folder-on-server] [destination]}
remote=${2:-memory-book}
dest=${3:-$HOME/memory-book-backups}/$(date +%Y-%m-%d_%H%M%S)
umask 077; mkdir -p "$dest"
tables="-t public.* -t auth.users -t auth.identities -t storage.buckets -t storage.objects"
ssh "$host" "cd $remote/deploy && docker compose exec -T db pg_dump -Fc --data-only -U supabase_admin $tables postgres" > "$dest/database.dump"
ssh "$host" "cd $remote/deploy && docker compose exec -T storage tar -C /var/lib/storage -czf - ." > "$dest/photos.tar.gz"
ssh "$host" "cat $remote/deploy/.env" > "$dest/server.env"
[ "$(head -c 5 "$dest/database.dump")" = PGDMP ] && gzip -t "$dest/photos.tar.gz" || { echo "The backup looks damaged."; exit 1; }
du -sh "$dest"
