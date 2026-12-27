#!/usr/bin/env bash
# Exercises deploy.sh against a made-up repository, with no server and no root:
# first deploy, a second one, an unhealthy one that must roll back, and refusals.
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
  "db:migrate": "node -e \"0\"" } }
JSON
npm install --package-lock-only --ignore-scripts >/dev/null 2>&1
commit() { git add -A && git commit -qm "$1" && git rev-parse HEAD; }
first="$(commit first)"

mkdir -p "$tmp/app/releases" "$tmp/app/repo" "$tmp/home"
echo "SESSION_SECRET=test" >"$tmp/env"
# Healthy unless the live release holds a file called "unhealthy".
export APP_ROOT="$tmp/app" ENV_FILE="$tmp/env" REPO_URL="$tmp/origin" AS_APP="" APP_HOME="$tmp/home"
export LOG_FILE="$tmp/deploy.log" LOCK_FILE="$tmp/lock" BACKUP_CMD="touch $tmp/backed-up" RESTART_CMD=true
export HEALTH_CMD="test ! -e $tmp/app/current/unhealthy" HEALTH_TRIES=2
# The script's output goes through tee, so wait for it to finish writing.
deploy() { "$here/deploy.sh" "$@" 2>&1 | cat >"$tmp/log"; }
live() { basename "$(readlink -f "$tmp/app/current")"; }

touch unhealthy && commit sick-first >/dev/null
deploy && fail "an unhealthy first deploy was reported as fine"
grep -q "no previous release" "$tmp/log" || fail "first failure misreported: $(cat "$tmp/log")"
rm "$tmp/app/current" && rm unhealthy && first="$(commit healthy)"

deploy || fail "first deploy: $(cat "$tmp/log")"
[ "$(live)" = "$first" ] || fail "first is not live"
[ -e "$tmp/backed-up" ] || fail "no backup before migrating"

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
# The reader goes away, as when an SSH connection drops: the deploy still finishes.
"$here/deploy.sh" "$second" 2>&1 | head -c 1 >/dev/null || true
[ "$(live)" = "$second" ] || fail "stopped when its output was closed"

# The backup follows DATABASE_URL.
mkdir "$tmp/bin"
# shellcheck disable=SC2016
printf '#!/bin/sh\nfor a; do last=$a; done\necho "$last"\n' >"$tmp/bin/pg_dump"
chmod +x "$tmp/bin/pg_dump"
echo 'DATABASE_URL=postgres://healthflow:x@127.0.0.1:5432/healthflow_restored' >"$tmp/env"
PATH="$tmp/bin:$PATH" BACKUP_DIR="$tmp/backups" AS_POSTGRES="" RECIPIENT_FILE="$tmp/none" \
  "$here/backup.sh" >/dev/null 2>&1 || fail "backup failed"
[ "$(cat "$tmp/backups/"*.dump)" = healthflow_restored ] || fail "backed up the wrong database"
echo "deploy and backup tests passed"
