#!/usr/bin/env bash
# Installs the network watchdog on the server: a script plus a systemd timer that
# runs it every minute and after every boot. Run from your own terminal (sudo asks
# for the server password once):
#
#   bash scripts/install-network-watchdog.sh
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-myserver}"

echo "==> copy to the server"
scp -q scripts/healthflow-net-watchdog.sh scripts/healthflow-net-watchdog.service \
  scripts/healthflow-net-watchdog.timer "$HOST:/tmp/"

echo "==> install and start"
ssh -t "$HOST" '
  set -e
  sudo install -m 755 /tmp/healthflow-net-watchdog.sh /usr/local/bin/healthflow-net-watchdog
  sudo install -m 644 /tmp/healthflow-net-watchdog.service /etc/systemd/system/healthflow-net-watchdog.service
  sudo install -m 644 /tmp/healthflow-net-watchdog.timer /etc/systemd/system/healthflow-net-watchdog.timer
  rm -f /tmp/healthflow-net-watchdog.sh /tmp/healthflow-net-watchdog.service /tmp/healthflow-net-watchdog.timer
  sudo systemctl daemon-reload
  sudo systemctl enable --now healthflow-net-watchdog.timer
  echo "--- one run now (should say nothing is wrong):"
  sudo systemctl start healthflow-net-watchdog.service
  journalctl -t healthflow-net-watchdog -n 3 --no-pager 2>/dev/null || true
  echo "--- timer:"
  systemctl list-timers healthflow-net-watchdog.timer --no-pager | head -3
  systemctl is-enabled healthflow-net-watchdog.timer
'
echo "done: the watchdog now runs every minute and after every boot"
