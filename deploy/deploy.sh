#!/usr/bin/env bash
# Builds and (re)starts everything. Safe to run again after any change.
set -euo pipefail
cd "$(dirname "$0")"
[ -f .env ] || { echo "Run ./setup-env.sh https://your-address first."; exit 1; }
docker compose up -d --wait db
docker compose up -d auth storage gateway
./migrate.sh
docker compose --profile app build app
docker compose --profile app up -d
. ./.env
for _ in $(seq 40); do
  curl -fsS -o /dev/null "http://127.0.0.1:${APP_PORT:-58300}/" 2>/dev/null && { echo "The app is running."; exit 0; }
  sleep 1
done
echo "The app did not answer. See: docker compose --profile app logs app"; exit 1
