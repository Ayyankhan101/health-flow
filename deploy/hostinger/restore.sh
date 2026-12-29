#!/usr/bin/env bash
# Restores a dump into a NEW database, never over an existing one. Takes the dumps of
# healthflow-backup and those scripts/backup.sh makes of a hosted database.
#   sudo healthflow-restore /var/backups/healthflow/healthflow-<time>.dump healthflow_restored
# To use it, point DATABASE_URL (or DEMO_DATABASE_URL) in /etc/healthflow/env at it and
# restart the app.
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
# From here on the database is ours, so a failure leaves a half-filled one behind.
trap 'echo "restore: FAILED, $database is incomplete. Before trying again: sudo -u postgres dropdb $database" >&2' EXIT
# Everything is made by the app's role, as after a migration: row level security lets
# nobody but the owner of a table read it.
as_owner() {
  # shellcheck disable=SC2086
  { echo "set role $OWNER;"; cat; } | $AS_POSTGRES psql -X -q -v ON_ERROR_STOP=1 --dbname="$database" >/dev/null
}
# Some servers mark columns with pg_attver, which others refuse. It holds no data.
# A dump of the public schema alone creates it, and a new database has it already.
definitions() {
  # shellcheck disable=SC2086
  $AS_POSTGRES pg_restore --section="$1" --no-owner --no-privileges --file=- <"$dump" |
    sed -E '/^ALTER TABLE .* SET \(pg_attver=[0-9]+\);$/d; /^CREATE SCHEMA public;$/d' | as_owner
}
definitions pre-data
# shellcheck disable=SC2086
$AS_POSTGRES pg_restore --section=data --no-owner --no-privileges --role="$OWNER" --exit-on-error --dbname="$database" <"$dump"
definitions post-data
trap - EXIT
echo "restore: done, into $database"
