#!/usr/bin/env bash
# Pull the server's daily pg_dump files onto this Mac (off-box copy).
# The server rotates its own copies after 14 days; keep the same window here.
set -euo pipefail

DEST="${HEALTHFLOW_BACKUP_DIR:-$HOME/HealthflowBackups}"
mkdir -p "$DEST"

rsync -az -e "ssh -o BatchMode=yes -o ConnectTimeout=10" \
  myserver:/var/backups/healthflow/ "$DEST/"

find "$DEST" -name 'healthflow-*.dump' -mtime +14 -delete
echo "pulled: $(ls -1 "$DEST" | wc -l | tr -d ' ') file(s) in $DEST"
