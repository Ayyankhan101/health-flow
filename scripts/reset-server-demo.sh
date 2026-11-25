#!/usr/bin/env bash
# Resets the server's demo data to a fresh, known state:
#   1. gzip'd pg_dump into the server's home directory (the way back),
#   2. clears patients, doctors, appointments, interviews, reports, payments and
#      logins and reloads the base demo (the clinic row and the append-only audit
#      log are KEPT; see SEED_KEEP_AUDIT in scripts/seed.ts),
#   3. adds the extra demo data (scripts/seed-demo.ts),
#   4. prints row counts.
#
#   bash scripts/reset-server-demo.sh
#
# Keeps these patient logins across the reset (comma separated, override with
# KEEP_ACCOUNTS). Run `bash scripts/deploy.sh` first if seed.ts changed.
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-myserver}"
REMOTE="${DEPLOY_REMOTE:-/srv/healthflow}"
KEEP="${KEEP_ACCOUNTS:-ayyan9466@gmail.com}"

echo "==> backup"
ssh "$HOST" "cd $REMOTE && set -a && . ./.env && set +a && F=\$HOME/pre-reset-\$(date +%Y%m%d-%H%M).sql.gz && pg_dump \"\$DATABASE_URL\" | gzip > \$F && ls -la \$F"

echo "==> reset and reload (audit log kept)"
ssh "$HOST" "cd $REMOTE && SEED_KEEP_AUDIT=1 SEED_KEEP_ACCOUNTS='$KEEP' npx tsx scripts/seed.ts && npx tsx scripts/seed-demo.ts"

echo "==> counts"
ssh "$HOST" "cd $REMOTE && set -a && . ./.env && set +a && psql \"\$DATABASE_URL\" -X -P pager=off -c \"select (select count(*) from clinic) as clinics, (select count(*) from doctor) as doctors, (select count(*) from patient) as patients, (select count(*) from patient_account) as accounts, (select count(*) from appointment) as appointments, (select count(*) from report) as reports, (select count(*) from audit_event) as audit_events\""
