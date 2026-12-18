#!/usr/bin/env bash
# Everything needed to run Healthflow on this machine: dependencies, .env,
# database, schema, demo data, dev server. Safe to run again. Needs Node and
# either Docker or a Postgres that DATABASE_URL already points at.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -d node_modules ] || npm ci --no-audit --no-fund

# An existing .env is never touched.
if [ ! -f .env ]; then
  echo "==> writing .env with fresh secrets and offline providers"
  sed \
    -e "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:${DB_PORT:-5433}/healthflow_mvp|" \
    -e "s|^TEST_DATABASE_URL=.*|TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:${DB_PORT:-5433}/healthflow_mvp_test|" \
    -e "s|^SESSION_SECRET=.*|SESSION_SECRET=$(openssl rand -hex 32)|" \
    -e "s|^PHONE_ENCRYPTION_KEY=.*|PHONE_ENCRYPTION_KEY=$(openssl rand -hex 32)|" \
    .env.example >.env
fi

# Prints "up", "down" or "hosted".
database_state() {
  node -e '
    require("dotenv").config({ quiet: true });
    const url = process.env.DATABASE_URL ?? "";
    let host;
    try { host = new URL(url).hostname; } catch { host = "invalid"; }
    if (!["", "localhost", "127.0.0.1", "[::1]"].includes(host)) { console.log("hosted"); process.exit(0); }
    const { Client } = require("pg");
    const client = new Client({ connectionString: url });
    client.connect().then(() => client.end()).then(
      () => console.log("up"),
      () => console.log("down"),
    );
  '
}

case "$(database_state)" in
  hosted)
    echo "DATABASE_URL in .env is not on this machine; this script only sets up a local one." >&2
    exit 1
    ;;
  down)
    echo "==> starting Postgres with Docker"
    docker compose up -d --wait db
    ;;
esac

npm run db:migrate
npm run db:seed
# This machine only: the demo passwords are public in the repository.
npm run dev -- -H 127.0.0.1
