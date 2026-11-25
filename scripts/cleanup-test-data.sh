#!/usr/bin/env bash
# Cleans automated-test and probe data off the server's database.
#
#   bash scripts/cleanup-test-data.sh dry-run   # show what would go; changes nothing
#   bash scripts/cleanup-test-data.sh apply     # back up first, then delete
#
# A gzip'd pg_dump is written to the server's home directory before any delete.
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-myserver}"
REMOTE="${DEPLOY_REMOTE:-/srv/healthflow}"
MODE="${1:-dry-run}"

run_sql() {
  # $1 = BEGIN/COMMIT wrapper end: ROLLBACK or COMMIT
  { echo "begin;"; cat scripts/cleanup-test-data.sql; echo "$1;"; } \
    | ssh "$HOST" "cd $REMOTE && set -a && . ./.env && set +a && psql \"\$DATABASE_URL\" -X -P pager=off -v ON_ERROR_STOP=1"
}

case "$MODE" in
  dry-run)
    echo "==> DRY RUN (everything is rolled back)"
    run_sql rollback
    ;;
  apply)
    echo "==> backup"
    ssh "$HOST" "cd $REMOTE && set -a && . ./.env && set +a && F=\$HOME/pre-cleanup-\$(date +%Y%m%d-%H%M).sql.gz && pg_dump \"\$DATABASE_URL\" | gzip > \$F && ls -la \$F"
    echo "==> delete"
    run_sql commit
    ;;
  *)
    echo "usage: $0 dry-run|apply" >&2
    exit 1
    ;;
esac
