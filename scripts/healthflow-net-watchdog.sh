#!/usr/bin/env bash
# healthflow-net-watchdog: if this machine has lost its internet connection,
# bring the network back, then make sure Tailscale is running again.
#
# Why: after a reboot the USB Wi-Fi adapter on the demo server once did not get
# online (eno1, the cable port, has no cable), so neither Tailscale nor the site
# could be reached and the machine had to be fixed by hand. Run every minute by
# healthflow-net-watchdog.timer (see scripts/install-network-watchdog.sh).
#
# It acts in steps, so a one-minute blip is left alone:
#   offline check 1      wait
#   offline check 2      turn the radio on, bring up the Wi-Fi / Ethernet profile
#   offline check 4      restart NetworkManager
#   then every 10th      restart NetworkManager again
# Back online: the counter resets and tailscaled is started if it is not running.
#
# Overridable for testing: STATE_DIR, PING_TARGET, ONLINE_CMD, NMCLI, SYSTEMCTL.
set -u

STATE_DIR="${STATE_DIR:-/run/healthflow-net}"
TARGET="${PING_TARGET:-1.1.1.1}"
NMCLI="${NMCLI:-nmcli}"
SYSTEMCTL="${SYSTEMCTL:-systemctl}"

log() {
  echo "healthflow-net-watchdog: $*"
  logger -t healthflow-net-watchdog "$*" 2>/dev/null || true
}

online() {
  if [ -n "${ONLINE_CMD:-}" ]; then
    eval "$ONLINE_CMD"
  else
    ping -c 1 -W 3 "$TARGET" >/dev/null 2>&1 || ping -c 1 -W 3 8.8.8.8 >/dev/null 2>&1
  fi
}

mkdir -p "$STATE_DIR"
COUNTER="$STATE_DIR/offline_checks"

if online; then
  if [ -f "$COUNTER" ]; then
    log "back online after $(cat "$COUNTER") offline check(s)"
    rm -f "$COUNTER"
  fi
  # The network being up is not enough: Tailscale is how the server is reached.
  if ! $SYSTEMCTL is-active --quiet tailscaled; then
    log "tailscaled is not running; starting it"
    $SYSTEMCTL start tailscaled
  fi
  exit 0
fi

checks=$(( $(cat "$COUNTER" 2>/dev/null || echo 0) + 1 ))
echo "$checks" > "$COUNTER"
log "offline (check $checks)"

if [ "$checks" -eq 2 ]; then
  log "turning the Wi-Fi radio on and bringing up the saved connections"
  $NMCLI radio wifi on
  # A machine can hold several saved Wi-Fi profiles (the demo server has two for the
  # same network): try each in turn until one connects.
  while IFS= read -r wifi_profile; do
    [ -n "$wifi_profile" ] || continue
    $NMCLI connection up "$wifi_profile" && break
  done < <($NMCLI -t -f NAME,TYPE connection show | awk -F: '$2=="802-11-wireless"{print $1}')
  eth_device=$($NMCLI -t -f DEVICE,TYPE device status | awk -F: '$2=="ethernet"{print $1; exit}')
  if [ -n "${eth_device:-}" ]; then
    $NMCLI device connect "$eth_device"
  fi
elif [ "$checks" -eq 4 ] || { [ "$checks" -gt 4 ] && [ $(( (checks - 4) % 10 )) -eq 0 ]; }; then
  log "restarting NetworkManager"
  $SYSTEMCTL restart NetworkManager
fi

exit 0
