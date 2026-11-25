#!/usr/bin/env bash
# Deploy the working tree to the Arch server: sync, install, build, migrate,
# restart. Requires key-based SSH to $DEPLOY_HOST (default: myserver) and the
# scoped sudoers rule in docs/deployment.md for the restart.
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-myserver}"
REMOTE="${DEPLOY_REMOTE:-/srv/healthflow}"

echo "==> sync to $HOST:$REMOTE"
rsync -az --delete \
  --exclude node_modules \
  --exclude .pgdata \
  --exclude .venv-voice \
  --exclude .next \
  --exclude .env \
  --exclude test-results \
  --exclude playwright-report \
  --exclude coverage \
  --exclude tsconfig.tsbuildinfo \
  --exclude pics \
  --exclude screenshots \
  --exclude .DS_Store \
  ./ "$HOST:$REMOTE/"

echo "==> install, build, migrate"
ssh "$HOST" "cd $REMOTE && npm ci --no-audit --no-fund && npm run build && npm run db:migrate"

echo "==> restart"
ssh "$HOST" "sudo -n systemctl restart healthflow.service && sleep 3 && systemctl is-active healthflow.service"

echo "==> verify"
ssh "$HOST" "curl -fsS -o /dev/null -w 'health=%{http_code}\n' http://127.0.0.1:3055/api/health"
echo "deploy done"
