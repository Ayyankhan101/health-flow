#!/usr/bin/env bash
# Tests scripts/healthflow-net-watchdog.sh with stand-in nmcli/systemctl, so no real
# network is touched:   bash scripts/test-net-watchdog.sh
set -u
cd "$(dirname "$0")/.."

T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export STATE_DIR="$T/state"
LOG="$T/calls.log"
: > "$LOG"

cat > "$T/nmcli" <<'EOF'
#!/usr/bin/env bash
echo "nmcli $*" >> "$CALLS_LOG"
case "$*" in
  *"connection show"*) echo "My Wifi:802-11-wireless"; echo "Wired:802-3-ethernet" ;;
  *"device status"*)   echo "wlan0:wifi"; echo "eno1:ethernet" ;;
esac
EOF
cat > "$T/systemctl" <<'EOF'
#!/usr/bin/env bash
echo "systemctl $*" >> "$CALLS_LOG"
if [ "$1" = "is-active" ]; then [ "${TAILSCALED_ACTIVE:-yes}" = "yes" ]; fi
EOF
chmod +x "$T/nmcli" "$T/systemctl"
export CALLS_LOG="$LOG" NMCLI="$T/nmcli" SYSTEMCTL="$T/systemctl"

fail=0
check() { # name, command that must succeed
  if eval "$2"; then echo "ok   - $1"; else echo "FAIL - $1"; fail=1; fi
}
run() { ONLINE_CMD="$1" bash scripts/healthflow-net-watchdog.sh >> "$T/out.log" 2>&1; }
since() { grep -c "$1" "$LOG"; }

# 1. Online and tailscaled running: nothing to do.
: > "$LOG"; : > "$T/out.log"
run "true"
check "online + tailscaled up: no actions" '[ "$(grep -vc "is-active" "$LOG")" -eq 0 ]'
check "online: no counter left behind" '[ ! -f "$STATE_DIR/offline_checks" ]'

# 2. Online but tailscaled stopped: start it.
: > "$LOG"; TAILSCALED_ACTIVE=no run "true"
check "online + tailscaled down: starts tailscaled" 'grep -q "systemctl start tailscaled" "$LOG"'

# 3. Offline: the escalation ladder.
: > "$LOG"; rm -rf "$STATE_DIR"
run "false"   # check 1
check "offline check 1: waits (no nmcli, no restart)" '[ "$(since "nmcli")" -eq 0 ] && [ "$(since "restart")" -eq 0 ]'
run "false"   # check 2
check "offline check 2: radio on"            'grep -q "nmcli radio wifi on" "$LOG"'
check "offline check 2: brings up the Wi-Fi profile by name" 'grep -q "nmcli connection up My Wifi" "$LOG"'
check "offline check 2: connects the ethernet device"        'grep -q "nmcli device connect eno1" "$LOG"'
check "offline check 2: does not restart NetworkManager yet" '[ "$(since "restart NetworkManager")" -eq 0 ]'
run "false"   # check 3
check "offline check 3: nothing new" '[ "$(since "restart NetworkManager")" -eq 0 ]'
run "false"   # check 4
check "offline check 4: restarts NetworkManager" '[ "$(since "restart NetworkManager")" -eq 1 ]'
for _ in 5 6 7 8 9 10 11 12 13; do run "false"; done
check "checks 5-13: no more restarts" '[ "$(since "restart NetworkManager")" -eq 1 ]'
run "false"   # check 14
check "offline check 14: restarts NetworkManager again" '[ "$(since "restart NetworkManager")" -eq 2 ]'

# 4. Back online: says so and resets the counter.
: > "$T/out.log"; run "true"
check "recovery is logged"      'grep -q "back online after 14 offline check" "$T/out.log"'
check "recovery resets counter" '[ ! -f "$STATE_DIR/offline_checks" ]'

[ "$fail" -eq 0 ] && echo "all net-watchdog checks passed" || { echo "SOME CHECKS FAILED"; exit 1; }
