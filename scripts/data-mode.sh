#!/usr/bin/env bash
# Switch the live site between the real data and the fictional demo data.
#
#   scripts/data-mode.sh status           which data the live site serves now
#   scripts/data-mode.sh setup            once: store the demo database URL and keys on Vercel
#   scripts/data-mode.sh demo             show the demo data (with the demo banner on every page)
#   scripts/data-mode.sh real             show the real data again
#
# Options: --dry-run  show what would run and change nothing
#          --yes      do not ask for confirmation (needed when not run in a terminal)
# Environment: HF_SITE             the live address (default https://healthflow-seven.vercel.app)
#              HF_DEMO_DIR         where healthflow-demo.env and healthflow-demo.keys.env are (default $HOME)
#              HF_DEMO_USER_PREFIX the demo database user must start with this (default hf_demo)
#
# demo and real change one Vercel Production variable, DATA_MODE, and redeploy: Vercel
# applies a changed variable only to a new deployment, so a switch takes a few minutes.
# The real DATABASE_URL, PHONE_ENCRYPTION_KEY and SESSION_SECRET are never read,
# changed or removed here: the real encryption key cannot be read back from Vercel, so
# overwriting it would make the real data unreadable for good. The demo database has its
# own copies, stored as DEMO_DATABASE_URL, DEMO_PHONE_ENCRYPTION_KEY and DEMO_SESSION_SECRET.
set -euo pipefail
SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(dirname "$SELF")/.."

SITE="${HF_SITE:-https://healthflow-seven.vercel.app}"
DEMO_DIR="${HF_DEMO_DIR:-$HOME}"
DEMO_USER_PREFIX="${HF_DEMO_USER_PREFIX:-hf_demo}"
POLL_SECONDS="${HF_POLL_SECONDS:-10}"
POLL_TRIES="${HF_POLL_TRIES:-60}"

die() {
  echo "error: $*" >&2
  exit 1
}

usage() {
  awk 'NR == 1 { next } /^#/ { sub(/^# ?/, ""); print; next } { exit }' "$SELF"
}

DRY=0
ASSUME_YES=0
ARGS=()
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY=1 ;;
    --yes) ASSUME_YES=1 ;;
    -*) die "unknown option $arg (the options are --dry-run and --yes)" ;;
    *) ARGS+=("$arg") ;;
  esac
done
[ "${#ARGS[@]}" -le 1 ] || die "too many arguments: give one of status, setup, demo, real"
COMMAND="${ARGS[0]:-}"

# The only variables this script may write, whatever a caller passes.
check_name() {
  case "$1" in
    DATA_MODE | DEMO_DATABASE_URL | DEMO_PHONE_ENCRYPTION_KEY | DEMO_SESSION_SECRET) ;;
    *) die "this script may not change $1" ;;
  esac
}

# The value comes from stdin, so it never appears in a process list or a log.
put_variable() {
  check_name "$1"
  if [ "$DRY" = 1 ]; then
    cat >/dev/null
    echo "+ vercel env add $1 production --sensitive --force --yes   (value from stdin)"
    return 0
  fi
  vercel env add "$1" production --sensitive --force --yes >/dev/null
}

run() {
  if [ "$DRY" = 1 ]; then echo "+ $*"; else "$@"; fi
}

confirm() {
  if [ "$ASSUME_YES" = 1 ] || [ "$DRY" = 1 ]; then return 0; fi
  [ -t 0 ] || die "this changes the live site: run it in a terminal, or add --yes"
  read -r -p "Continue? [y/N] " answer
  case "$answer" in y | Y | yes | YES) ;; *) die "stopped, nothing changed" ;; esac
}

fetch_health() {
  curl -sS --max-time 20 "$SITE/api/health" 2>/dev/null || true
}

# What a health response says: real, demo, invalid, or one of
#   unknown     the health check of code that has no demo mode yet
#   broken      something else, such as a Vercel error page
#   unreachable no answer
health_state() {
  local body="$1" mode
  if [ -z "$body" ]; then
    echo unreachable
    return 0
  fi
  mode=$(sed -n 's/.*"mode":"\([a-z]*\)".*/\1/p' <<<"$body")
  if [ -n "$mode" ]; then
    echo "$mode"
  elif grep -q '"ok":' <<<"$body"; then
    echo unknown
  else
    echo broken
  fi
}

database_up() {
  grep -q '"ok":true' <<<"$1"
}

require_demo_variables() {
  local listed missing="" name
  listed=$(vercel env ls production 2>&1) || die "could not list the Production variables: $listed"
  for name in DEMO_DATABASE_URL DEMO_PHONE_ENCRYPTION_KEY DEMO_SESSION_SECRET; do
    grep -qE "^[[:space:]]*$name[[:space:]]" <<<"$listed" || missing="$missing $name"
  done
  if [ -n "$missing" ]; then
    die "Production is missing:$missing. Run 'scripts/data-mode.sh setup' first, otherwise the live site would stop working."
  fi
}

# The deployment the live address serves now. Redeploying that one keeps the code as it is.
current_deployment() {
  local info id target
  info=$(vercel inspect "${SITE#https://}" 2>&1) || die "could not look up $SITE on Vercel: $info"
  id=$(awk '$1 == "id" { print $2; exit }' <<<"$info")
  target=$(awk '$1 == "target" { print $2; exit }' <<<"$info")
  [ -n "$id" ] || die "could not read the deployment id of $SITE"
  [ "$target" = production ] || die "$SITE does not point at a Production deployment (it says '$target')"
  echo "$id"
}

wait_for_mode() {
  local want="$1" previous="$2" tries=0 body state="unreachable"
  while [ "$tries" -lt "$POLL_TRIES" ]; do
    body=$(fetch_health)
    state=$(health_state "$body")
    if [ "$state" = "$want" ] && database_up "$body"; then
      echo "Done. $SITE now serves $want data."
      return 0
    fi
    tries=$((tries + 1))
    sleep "$POLL_SECONDS"
  done
  die "$SITE still reports '$state' (or its database is not answering) after $POLL_TRIES checks, so the switch did not take effect. DATA_MODE on Vercel is now '$want'. If the build failed, undo it with: scripts/data-mode.sh $previous"
}

switch_to() {
  local want="$1" state previous deployment
  state=$(health_state "$(fetch_health)")
  echo "$SITE reports: $state"
  if [ "$want" = demo ]; then
    case "$state" in
      unreachable | broken) die "$SITE is not answering with its health check. Fix the site first." ;;
      unknown) die "the live site has no demo-mode code yet (its /api/health has no mode). Merge and deploy the demo-mode change first." ;;
      demo)
        echo "Already serving demo data. Nothing to do."
        return 0
        ;;
    esac
    require_demo_variables
    echo
    echo "While demo data is on, every visitor sees fictional data, real accounts cannot sign in,"
    echo "and anything a visitor enters goes to the demo database. Switch back with: scripts/data-mode.sh real"
    echo "If a deploy adds a migration while demo is on, apply it to the demo database by hand"
    echo "(DATABASE_URL=<demo url> npm run db:migrate), or demo pages will fail."
  else
    echo "This sets DATA_MODE=real and redeploys even if the site already says real:"
    echo "it also repairs a switch that stopped half way."
  fi
  confirm

  # What to put back if the redeploy fails: what the live site serves now.
  previous=real
  [ "$state" = demo ] && previous=demo
  deployment=$(current_deployment)
  echo "Setting DATA_MODE=$want on Production, then redeploying $deployment ..."
  printf '%s' "$want" | put_variable DATA_MODE
  if ! run vercel redeploy "$deployment" --target production; then
    if printf '%s' "$previous" | put_variable DATA_MODE; then
      die "the redeploy failed, so DATA_MODE was put back to '$previous' and the live site is unchanged"
    fi
    die "the redeploy failed and DATA_MODE could not be put back. Run: scripts/data-mode.sh $previous"
  fi
  if [ "$DRY" = 1 ]; then
    echo "(dry run: nothing changed)"
    return 0
  fi
  wait_for_mode "$want" "$previous"
}

# Reads NAME=value from a dotenv file as text: nothing is expanded or run, and nothing
# comes from the caller's environment, so a missing key is empty, never someone else's value.
read_value() {
  local line
  line=$(grep -m1 -E "^(export )?$2=" "$1" || true)
  line=${line#export }
  line=${line#"$2="}
  case "$line" in
    \"*\") line=${line#\"}; line=${line%\"} ;;
    \'*\') line=${line#\'}; line=${line%\'} ;;
  esac
  printf '%s' "$line"
}

setup() {
  local envfile="$DEMO_DIR/healthflow-demo.env" keysfile="$DEMO_DIR/healthflow-demo.keys.env"
  local url key session rest authority user host
  [ -r "$envfile" ] && [ -r "$keysfile" ] || die "need $envfile and $keysfile (the demo database URL and keys)"
  url=$(read_value "$envfile" DATABASE_URL)
  key=$(read_value "$keysfile" PHONE_ENCRYPTION_KEY)
  session=$(read_value "$keysfile" SESSION_SECRET)
  [ -n "$url" ] || die "no DATABASE_URL in $envfile"
  [ "${#key}" -ge 32 ] || die "no PHONE_ENCRYPTION_KEY of 32 characters or more in $keysfile"
  [ "${#session}" -ge 32 ] || die "no SESSION_SECRET of 32 characters or more in $keysfile"

  # Show where it points, without the password, and refuse anything that is not the demo database.
  rest=${url#*://}
  [ "$rest" != "$url" ] || die "the database URL in $envfile is not a URL"
  authority=${rest%%/*}
  authority=${authority%%\?*}
  case "$authority" in *@*) ;; *) die "the database URL in $envfile has no user" ;; esac
  user=${authority%@*}
  user=${user%%:*}
  host=${authority##*@}
  host=${host%%:*}
  echo "Demo database: user $user on $host"
  case "$user" in
    "$DEMO_USER_PREFIX"*) ;;
    *) die "that user does not start with '$DEMO_USER_PREFIX', so it may not be the demo database. Stopped: nothing was stored." ;;
  esac
  confirm
  printf '%s' "$url" | put_variable DEMO_DATABASE_URL
  printf '%s' "$key" | put_variable DEMO_PHONE_ENCRYPTION_KEY
  printf '%s' "$session" | put_variable DEMO_SESSION_SECRET
  if [ "$DRY" = 1 ]; then
    echo "(dry run: nothing stored)"
  else
    echo "Stored on Production. The live site does not change until you run: scripts/data-mode.sh demo"
  fi
}

case "$COMMAND" in
  status)
    body=$(fetch_health)
    state=$(health_state "$body")
    case "$state" in
      unknown) echo "$SITE has no demo-mode code yet, so it serves the real data" ;;
      unreachable) echo "$SITE cannot be reached" ;;
      broken) echo "$SITE answers with an error page, not its health check" ;;
      *)
        echo "$SITE serves: $state data"
        database_up "$body" || echo "WARNING: its health check says the database is not answering"
        ;;
    esac
    ;;
  setup) setup ;;
  demo | real) switch_to "$COMMAND" ;;
  *)
    usage
    exit 2
    ;;
esac
