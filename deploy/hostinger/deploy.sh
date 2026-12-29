#!/usr/bin/env bash
# Installed on the server as healthflow-deploy. Builds a commit of main in a new
# folder, backs up, migrates, switches over, and switches back if the app is unhealthy.
#   sudo healthflow-deploy            latest main
#   sudo healthflow-deploy <commit>   an earlier or specific commit of main
# Migrations are never undone.
set -euo pipefail

# These defaults are for the server; test.sh overrides them.
APP_ROOT="${APP_ROOT:-/srv/healthflow}"
ENV_FILE="${ENV_FILE:-/etc/healthflow/env}"
REPO_URL="${REPO_URL:-https://github.com/Ayyankhan101/health-flow.git}"
AS_APP="${AS_APP-runuser -u healthflow --}"
BACKUP_CMD="${BACKUP_CMD:-/usr/local/sbin/healthflow-backup}"
RESTART_CMD="${RESTART_CMD:-systemctl restart healthflow.service}"
HEALTH_CMD="${HEALTH_CMD:-serves_the_right_data}"
HEALTH_TRIES="${HEALTH_TRIES:-20}"
APP_HOME="${APP_HOME:-/var/lib/healthflow}"
# In folders only root can write, because root opens these.
LOCK_FILE="${LOCK_FILE:-/run/healthflow-deploy.lock}"
LOG_FILE="${LOG_FILE:-/var/log/healthflow-deploy.log}"
KEEP=5

die() { echo "deploy: $*" >&2; exit 1; }
ref="${1:-main}"
[[ "$ref" = main || "$ref" =~ ^[0-9a-f]{7,40}$ ]] || die "give a commit id, or nothing for main"

# A dropped SSH connection must not stop a deploy halfway: ignore the hang-up and
# keep writing to the log when the terminal has gone.
trap '' HUP PIPE
exec > >(exec tee -p -a "$LOG_FILE") 2>&1

exec 9>"$LOCK_FILE"
flock -n 9 || die "another deploy is running"
cd "$APP_ROOT"

# Unquoted on purpose below: each of these is a command with its arguments.
# shellcheck disable=SC2086
# Children do not get the lock, so a leftover process cannot block the next deploy.
as_app() { $AS_APP env HOME="$APP_HOME" "$@" 9>&-; }

[ -f repo/HEAD ] || as_app git clone -q --mirror "$REPO_URL" repo
as_app git -C repo fetch -q --prune origin
commit="$(as_app git -C repo rev-parse --verify -q "$ref^{commit}")" || die "no such commit: $ref"
as_app git -C repo merge-base --is-ancestor "$commit" main || die "$ref is not on main"

release="$APP_ROOT/releases/$commit"
previous=""
[ ! -L current ] || previous="$(readlink -f current)"
[ "$previous" != "$release" ] || die "$commit is already live"
# Keep the newest few releases, and always the live one.
find "$APP_ROOT/releases" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\0' | sort -z -rn |
  tail -z -n +$((KEEP + 1)) | cut -z -d' ' -f2- | while IFS= read -r -d '' old; do
  [ "$old" = "$previous" ] || rm -rf "$old"
done

rm -rf "$release"
as_app mkdir "$release"
as_app git -C repo archive "$commit" | as_app tar -x -C "$release"

(
  cd "$release"
  # Dev dependencies too: the build needs typescript and the migration needs tsx.
  as_app env HUSKY=0 npm ci --include=dev --no-audit --no-fund
)

# Loaded only now, so an install script does not simply find the keys in its environment.
# It does run as the app's user, which can read them from the running app: dependencies
# are trusted here, as they are when the app itself runs.
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

(
  cd "$release"
  as_app env NODE_ENV=production npm run check:env
  as_app env NODE_ENV=production npm run build
)
# shellcheck disable=SC2086
$BACKUP_CMD
migrate() { (cd "$release" && DATABASE_URL="$1" as_app env NODE_ENV=production npm run db:migrate); }
migrate "$DATABASE_URL"
# The app's own migration never touches the demo database, so it is named here.
if [ -n "${DEMO_DATABASE_URL:-}" ]; then migrate "$DEMO_DATABASE_URL"; fi

# Answering is not enough: a lost DATA_MODE would show the real data instead of the demo.
serves_the_right_data() {
  curl -fsS --max-time 5 http://127.0.0.1:3055/api/health | grep -q "\"mode\":\"${DATA_MODE:-real}\""
}

switch_to() {
  # Joined, because bash does not stop at a failed command inside an "if".
  # shellcheck disable=SC2086
  ln -sfn "$1" "$APP_ROOT/current.new" &&
    mv -T "$APP_ROOT/current.new" "$APP_ROOT/current" &&
    $RESTART_CMD 9>&-
}
healthy() {
  for _ in $(seq "$HEALTH_TRIES"); do
    # shellcheck disable=SC2086
    $HEALTH_CMD && return 0
    sleep 1
  done
  return 1
}

if switch_to "$release" && healthy; then
  echo "deploy: $commit is live"
else
  if [ -n "$previous" ] && [ -d "$previous" ]; then
    switch_to "$previous" || true
    healthy || die "$commit failed, and the previous release is not healthy either"
    die "$commit failed; went back to ${previous##*/}"
  fi
  # Nothing is live, so the same commit can be tried again once the cause is fixed.
  rm -f "$APP_ROOT/current"
  die "$commit failed and there is no previous release"
fi
