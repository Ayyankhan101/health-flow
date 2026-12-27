#!/usr/bin/env bash
# Daily database dump, kept 14 days. If /etc/healthflow/backup.pub holds an age
# public key, an encrypted copy is put in outbox/ for copying off the server.
# The keys in /etc/healthflow/env are NOT in the dump: keep them separately.
set -euo pipefail
umask 077

BACKUP_DIR="${BACKUP_DIR:-/var/backups/healthflow}"
ENV_FILE="${ENV_FILE:-/etc/healthflow/env}"
# The database the app is using now, which after a restore is not the original one.
DB_NAME="${DB_NAME:-$(sed -n 's#^DATABASE_URL=[^?]*/\([a-z0-9_]*\)\(?.*\)\{0,1\}$#\1#p' "$ENV_FILE")}"
[ -n "$DB_NAME" ] || { echo "backup: no database name in DATABASE_URL in $ENV_FILE" >&2; exit 1; }
AS_POSTGRES="${AS_POSTGRES-runuser -u postgres --}"
RECIPIENT_FILE="${RECIPIENT_FILE:-/etc/healthflow/backup.pub}"
OUTBOX_GROUP="${OUTBOX_GROUP-healthflow-deploy}"

mkdir -p "$BACKUP_DIR/outbox"
chmod 711 "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
dump="$BACKUP_DIR/healthflow-$stamp.dump"
# shellcheck disable=SC2086
$AS_POSTGRES pg_dump --format=custom "$DB_NAME" >"$dump.part"
mv "$dump.part" "$dump"

if [ -s "$RECIPIENT_FILE" ]; then
  copy="$BACKUP_DIR/outbox/healthflow-$stamp.dump.age"
  age -R "$RECIPIENT_FILE" -o "$copy" "$dump"
  if [ -n "$OUTBOX_GROUP" ]; then
    chgrp "$OUTBOX_GROUP" "$BACKUP_DIR/outbox" "$copy"
    chmod 750 "$BACKUP_DIR/outbox"
    chmod 640 "$copy"
  fi
else
  echo "backup: no $RECIPIENT_FILE, so no copy can leave this server" >&2
fi
find "$BACKUP_DIR" -name 'healthflow-*.dump*' -mtime +14 -delete
echo "backup: $dump"
