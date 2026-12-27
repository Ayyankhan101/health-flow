#!/usr/bin/env bash
# Back up a hosted database to this machine, then prove the file can be restored.
#
#   DATABASE_URL='<session pooler string, port 5432>' \
#   DATABASE_CA_CERT="$(cat <the provider's CA certificate>)" bash scripts/backup.sh
#
# The dump is restored into a throwaway Postgres that is deleted afterwards, and
# every table must hold as many rows as it did in the hosted database. Names,
# contacts and clinical text are encrypted inside the dump: without that
# database's PHONE_ENCRYPTION_KEY they cannot be read, so keep the key too, and
# not beside the file. Never put a dump in this repository, which is public.
set -euo pipefail
umask 077

: "${DATABASE_URL:?Set DATABASE_URL to the session pooler string (port 5432).}"
DEST="${HEALTHFLOW_BACKUP_DIR:-$HOME/HealthflowBackups}"
BIN="${POSTGRES_BIN:-$(dirname "$(command -v pg_dump)")}"
ROOT="$(cd "$(dirname "$0")/.." && pwd -P)"

mkdir -p "$DEST"
case "$(cd "$DEST" && pwd -P)/" in
  "$ROOT"/*)
    echo "Choose a folder outside the repository." >&2
    exit 1
    ;;
esac

FILE="$DEST/healthflow-$(date -u +%Y%m%dT%H%M%SZ).dump"
export PART="$FILE.part"
WORK="$(mktemp -d /tmp/hf-restore.XXXXXX)"
cleanup() {
  "$BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
  rm -f "$PART"
}
trap cleanup EXIT

# One "table count" line for each table of the app.
COUNTS="select table_name || ' ' || (xpath('/row/n/text()', query_to_xml(
    format('select count(*) as n from public.%I', table_name), false, true, '')))[1]
  from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE'
  order by 1;"

# Passwords stay out of the process list: the connection string is read from the
# environment by a service file only this user can open.
export PGSERVICEFILE="$WORK/service"
python3 - "$PGSERVICEFILE" <<'PY'
import os, sys
from urllib.parse import unquote, urlsplit

url = urlsplit(os.environ["DATABASE_URL"])
local = url.hostname in ("127.0.0.1", "localhost")
lines = {
    "host": url.hostname,
    "port": url.port or 5432,
    "user": unquote(url.username or ""),
    "password": unquote(url.password or ""),
    "dbname": url.path.lstrip("/"),
    "sslmode": "prefer" if local else "verify-full",
}
if not local:
    ca = os.environ.get("DATABASE_CA_CERT", "").replace("\\n", "\n")
    if not ca:
        sys.exit("Set DATABASE_CA_CERT, so that the server can be verified.")
    lines["sslrootcert"] = sys.argv[1] + ".pem"
    with open(lines["sslrootcert"], "w") as file:
        file.write(ca)
with open(sys.argv[1], "w") as file:
    file.write("[source]\n" + "".join(f"{k}={v}\n" for k, v in lines.items() if v != ""))
PY

# The rows are counted in the very snapshot that is dumped, so people may keep
# using the site meanwhile.
export WORK BIN
"$BIN/psql" "service=source" -X -q -At -v ON_ERROR_STOP=1 <<SQL
begin isolation level repeatable read read only;
select pg_export_snapshot() as snapshot \gset
\setenv SNAPSHOT :snapshot
\o $WORK/before
$COUNTS
\o
\! "\$BIN/pg_dump" service=source --snapshot="\$SNAPSHOT" --format=custom --schema=public --no-owner --no-privileges --file="\$PART" && touch "\$WORK/dumped"
commit;
SQL
if [ ! -e "$WORK/dumped" ]; then
  echo "The dump failed, so nothing was kept." >&2
  exit 1
fi

"$BIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
"$BIN/pg_ctl" -D "$WORK/data" -w -l "$WORK/log" \
  -o "-c listen_addresses='' -c unix_socket_directories='$WORK'" start >/dev/null
COPY="host=$WORK user=postgres dbname=postgres"
"$BIN/psql" "$COPY" -Xq -c 'drop schema public cascade'
# Supabase marks columns with a setting of its own, which any other Postgres refuses.
# It means nothing outside Supabase, so the definitions are restored without it.
definitions() {
  "$BIN/pg_restore" --section="$1" --no-owner --no-privileges --file=- "$PART" |
    sed -E '/^ALTER TABLE .* SET \(pg_attver=[0-9]+\);$/d' |
    "$BIN/psql" "$COPY" -X -q -v ON_ERROR_STOP=1 >/dev/null
}
definitions pre-data
"$BIN/pg_restore" --dbname="$COPY" --section=data --no-owner --no-privileges --exit-on-error "$PART"
definitions post-data
"$BIN/psql" "$COPY" -X -At -v ON_ERROR_STOP=1 -c "$COUNTS" >"$WORK/after"

if [ ! -s "$WORK/before" ] || ! diff "$WORK/before" "$WORK/after"; then
  echo "The restored copy does not match, so it was not kept." >&2
  exit 1
fi
mv "$PART" "$FILE"
echo "Backed up and restored: $(wc -l <"$WORK/after" | tr -d ' ') tables, $(awk '{n += $2} END {print n}' "$WORK/after") rows"
echo "$FILE"
