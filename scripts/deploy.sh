#!/usr/bin/env bash
# Deploy the working tree to the Arch server: sync, install, build, migrate,
# restart. Requires key-based SSH to $DEPLOY_HOST (default: myserver) and the
# scoped sudoers rule in docs/deployment.md for the restart.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${CONFIRM_SRS_MIGRATION:-}" != "yes" ]; then
  echo "Refusing: this moves the previous product's tables into legacy_mvp on the server." >&2
  echo "Read docs/deployment.md, take a pg_dump, then set CONFIRM_SRS_MIGRATION=yes." >&2
  exit 1
fi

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
# Clear Next's build cache first: with it, a change that only touches Tailwind
# class names reuses the previous stylesheet and the new classes silently do not
# exist on the server (found 2026-11-25). Only the cache goes; the running build
# in .next stays up until the restart below.
ssh "$HOST" "cd $REMOTE && rm -rf .next/cache && npm ci --no-audit --no-fund && NODE_ENV=production npm run check:env && npm run build && npm run db:migrate"

echo "==> restart"
ssh "$HOST" "sudo -n systemctl restart healthflow.service && sleep 3 && systemctl is-active healthflow.service"

echo "==> verify"
ssh "$HOST" "curl -fsS -o /dev/null -w 'health=%{http_code}\n' http://127.0.0.1:3055/api/health"
echo "deploy done"
