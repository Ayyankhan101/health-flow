#!/usr/bin/env bash
# Exercises deploy.sh, backup.sh and restore.sh with a made-up repository and stand-ins
# for the database tools: no server and no root. Needs Linux.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail() { echo "FAIL: $*" >&2; exit 1; }

git init -q -b main "$tmp/origin"
cd "$tmp/origin"
git config user.email test@example.test
git config user.name test
cat >package.json <<'JSON'
{ "name": "fake", "version": "1.0.0", "scripts": {
  "check:env": "node -e \"process.exit(process.env.SESSION_SECRET ? 0 : 1)\"",
  "build": "node -e \"process.exit(require('fs').existsSync('broken-build') ? 1 : 0)\"",
  "db:migrate": "node -e \"require('fs').appendFileSync(process.env.HOME + '/migrated', process.env.DATABASE_URL + ' ')\"" } }
JSON
npm install --package-lock-only --ignore-scripts >/dev/null 2>&1
commit() { git add -A && git commit -qm "$1" && git rev-parse HEAD; }
first="$(commit first)"

mkdir -p "$tmp/app/releases" "$tmp/app/repo" "$tmp/home"
printf 'SESSION_SECRET=test\nDATA_MODE=demo\nDATABASE_URL=real\nDEMO_DATABASE_URL=demo\n' >"$tmp/env"
# Healthy unless the live release holds a file called "unhealthy".
export APP_ROOT="$tmp/app" ENV_FILE="$tmp/env" REPO_URL="$tmp/origin" AS_APP="" APP_HOME="$tmp/home"
export LOG_FILE="$tmp/deploy.log" LOCK_FILE="$tmp/lock" BACKUP_CMD="touch $tmp/backed-up" RESTART_CMD=true
export HEALTH_CMD="test ! -e $tmp/app/current/unhealthy" HEALTH_TRIES=2
# The script's output goes through tee, so wait for it to finish writing.
deploy() { "$here/deploy.sh" "$@" 2>&1 | cat >"$tmp/log"; }
live() { basename "$(readlink -f "$tmp/app/current")"; }

(HEALTH_CMD=false; deploy) && fail "an unhealthy first deploy was reported as fine"
grep -q "no previous release" "$tmp/log" || fail "first failure misreported: $(cat "$tmp/log")"
# As after a wrong setting was put right: the same commit can be tried again.
deploy || fail "first deploy: $(cat "$tmp/log")"
[ "$(live)" = "$first" ] || fail "first is not live"
[ -e "$tmp/backed-up" ] || fail "no backup before migrating"
# The unhealthy first deploy migrated both once already.
[ "$(cat "$tmp/home/migrated")" = "real demo real demo " ] ||
  fail "did not migrate the real and the demo database: $(cat "$tmp/home/migrated")"

echo two >two && second="$(commit second)"
deploy || fail "second deploy: $(cat "$tmp/log")"
[ "$(live)" = "$second" ] || fail "second is not live"

touch unhealthy && commit sick >/dev/null
deploy && fail "an unhealthy release was reported as fine"
[ "$(live)" = "$second" ] || fail "did not roll back"
grep -q "went back" "$tmp/log" || fail "rollback not reported: $(cat "$tmp/log")"

rm unhealthy && touch broken-build && commit broken >/dev/null
rm -f "$tmp/backed-up"
deploy && fail "a broken build deployed"
[ "$(live)" = "$second" ] || fail "a broken build changed what is live"
[ ! -e "$tmp/backed-up" ] || fail "went past a broken build"

git checkout -q -b side && rm broken-build && side="$(commit side)" && git checkout -q main
deploy "$side" && fail "deployed a commit that is not on main"
deploy 'main; true' && fail "accepted a strange argument"
deploy "$second" && fail "redeployed what is live"
deploy "$first" || fail "going back by commit: $(cat "$tmp/log")"
[ "$(live)" = "$first" ] || fail "first is not live again"
# A switch that does not happen must not be reported as live.
mkdir "$tmp/broken"
printf '#!/bin/sh\nexit 1\n' | tee "$tmp/broken/ln" >"$tmp/broken/pg_restore"
chmod +x "$tmp/broken/"*
(PATH="$tmp/broken:$PATH" deploy "$second") && fail "reported live without switching"
[ "$(live)" = "$first" ] || fail "a failed switch changed what is live"
# The reader goes away, as when an SSH connection drops: the deploy still finishes.
"$here/deploy.sh" "$second" 2>&1 | head -c 1 >/dev/null || true
[ "$(live)" = "$second" ] || fail "stopped when its output was closed"

# A release that serves the other data than DATA_MODE asks for is not healthy.
mkdir "$tmp/bin"
serves() {
  printf '#!/bin/sh\necho %s\n' "'{\"ok\":true,\"database\":\"up\",\"mode\":\"$1\"}'" >"$tmp/bin/curl"
  chmod +x "$tmp/bin/curl"
}
serves real
(unset HEALTH_CMD; PATH="$tmp/bin:$PATH" deploy "$first") && fail "went live with the wrong data"
[ "$(live)" = "$second" ] || fail "the wrong data stayed live"
serves demo
(unset HEALTH_CMD; PATH="$tmp/bin:$PATH" deploy "$first") || fail "right data refused: $(cat "$tmp/log")"

# The backup takes both databases, under the names the settings hold now.
# shellcheck disable=SC2016
printf '#!/bin/sh\nfor a; do last=$a; done\necho "$last"\n' >"$tmp/bin/pg_dump"
chmod +x "$tmp/bin/pg_dump"
printf '%s\n' 'DATABASE_URL=postgres://healthflow:x@127.0.0.1:5432/healthflow_restored' \
  'DEMO_DATABASE_URL=postgres://healthflow:x@127.0.0.1:5432/healthflow_demo' >"$tmp/env"
PATH="$tmp/bin:$PATH" BACKUP_DIR="$tmp/backups" AS_POSTGRES="" RECIPIENT_FILE="$tmp/none" \
  "$here/backup.sh" >/dev/null 2>&1 || fail "backup failed"
[ "$(cat "$tmp/backups/"*.dump | sort | tr '\n' ' ')" = "healthflow_demo healthflow_restored " ] ||
  fail "did not back up both databases"

# A restore that breaks off says that its database is incomplete. One that is refused
# because the name is taken must not: that database is somebody's data.
restore() { PATH="$tmp/broken:$tmp/bin:$PATH" AS_POSTGRES="" "$here/restore.sh" "$tmp/env" copy >"$tmp/log" 2>&1; }
printf '#!/bin/sh\ncat >/dev/null\n' >"$tmp/bin/psql"
printf '#!/bin/sh\nexit 0\n' >"$tmp/bin/createdb"
chmod +x "$tmp/bin/"*
restore && fail "a broken restore was reported as fine"
grep -q "incomplete.*dropdb copy" "$tmp/log" || fail "broken restore not explained: $(cat "$tmp/log")"
printf '#!/bin/sh\nexit 1\n' >"$tmp/bin/createdb"
restore && fail "restored over an existing database"
grep -q dropdb "$tmp/log" && fail "advised to drop a database it did not make"
echo "deploy, backup and restore tests passed"
