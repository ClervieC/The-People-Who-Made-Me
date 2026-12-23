#!/usr/bin/env bash
# Schedules `npm run backup` every Sunday at 18:00 on this Mac (or at next wake-up).
# Run it again after changing scripts/backup.mjs or .env.vercel.
#   Remove it: scripts/install-weekly-backup.sh --remove
set -euo pipefail
cd "$(dirname "$0")/.."
label=com.memory-book.backup
domain="gui/$(id -u)"
home="$HOME/Library/Application Support/memory-book"
plist="$HOME/Library/LaunchAgents/$label.plist"
launchctl bootout "$domain/$label" 2>/dev/null || true
if [ "${1:-}" = --remove ]; then
  rm -f "$plist"
  rm -rf "$home"
  echo "Weekly backup removed. Saved copies are kept."
  exit 0
fi

# Background jobs can't read the Desktop, so a self-contained copy lives in Library.
umask 077
mkdir -p "$home" "$HOME/Library/LaunchAgents"
npx esbuild scripts/backup.mjs --bundle --platform=node --format=esm --log-level=warning --outfile="$home/backup.mjs" \
  --banner:js='import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);'
grep -E '^(DATABASE_URL|SUPABASE_URL|SUPABASE_SECRET_KEY)=' .env.vercel > "$home/env"
node_path=$(command -v node)

cat > "$home/run.sh" <<RUN
#!/bin/bash
# After waking up, the network can take a moment.
cd "$home"
for try in 1 2 3; do
  "$node_path" --env-file=env backup.mjs && exit 0
  sleep 60
done
osascript -e 'display notification "Open the project folder and run: npm run backup" with title "The memory book backup failed"'
exit 1
RUN
chmod 700 "$home/run.sh"

cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$home/run.sh</string></array>
  <key>StartCalendarInterval</key><dict><key>Weekday</key><integer>0</integer><key>Hour</key><integer>18</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$home/backup.log</string>
  <key>StandardErrorPath</key><string>$home/backup.log</string>
</dict></plist>
PLIST
plutil -lint -s "$plist"
launchctl bootstrap "$domain" "$plist"
echo "Scheduled every Sunday at 18:00. Copies go to ~/memory-book-backups"
