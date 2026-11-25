#!/usr/bin/env bash
# Installs the voice sidecar as a systemd service on the server so it starts on
# boot and restarts if it crashes. Run from your own terminal: sudo asks for the
# server password once (there is no passwordless rule for this).
#
#   bash scripts/install-voice-service.sh
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-myserver}"

echo "==> copy the unit to the server"
scp -q scripts/healthflow-voice.service "$HOST:/tmp/healthflow-voice.service"

echo "==> install, stop the hand-started sidecar, enable and start the service"
ssh -t "$HOST" '
  set -e
  sudo install -m 644 /tmp/healthflow-voice.service /etc/systemd/system/healthflow-voice.service
  rm -f /tmp/healthflow-voice.service
  sudo systemctl daemon-reload
  # The old nohup process holds port 8090; stop it (it runs as this user).
  PID=$(ss -ltnp 2>/dev/null | grep ":8090 " | grep -o "pid=[0-9]*" | head -1 | cut -d= -f2)
  if [ -n "$PID" ]; then kill "$PID"; sleep 5; fi
  sudo systemctl enable --now healthflow-voice.service
  echo "waiting for the models to load (about 100 s)..."
  for i in $(seq 1 90); do
    curl -s -m 3 http://127.0.0.1:8090/health | grep -q "models_loaded\":true" && break
    sleep 4
  done
  curl -s -m 3 http://127.0.0.1:8090/health; echo
  systemctl is-enabled healthflow-voice.service
  systemctl is-active healthflow-voice.service
'
echo "done: voice now starts on boot"
