#!/usr/bin/env bash
# Restores a dump into a NEW database, never over an existing one.
#   sudo healthflow-restore /var/backups/healthflow/healthflow-<time>.dump healthflow_restored
# To use it, point DATABASE_URL in /etc/healthflow/env at it and restart the app.
set -euo pipefail

AS_POSTGRES="${AS_POSTGRES-runuser -u postgres --}"
OWNER="${OWNER:-healthflow}"

die() { echo "restore: $*" >&2; exit 1; }
[ $# = 2 ] || die "usage: restore <dump file> <new database name>"
dump="$1"
database="$2"
[ -r "$dump" ] || die "cannot read $dump"
[[ "$database" =~ ^[a-z][a-z0-9_]{0,62}$ ]] || die "not a database name: $database"

# createdb fails if the name is taken, which is the protection.
# shellcheck disable=SC2086
$AS_POSTGRES createdb --owner="$OWNER" "$database"
# Objects belong to the app's role, as after a migration.
# shellcheck disable=SC2086
$AS_POSTGRES pg_restore --no-owner --role="$OWNER" --exit-on-error --dbname="$database" <"$dump"
echo "restore: done, into $database"
