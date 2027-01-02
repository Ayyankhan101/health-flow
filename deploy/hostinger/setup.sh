#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 24.04 server. Run as root ON THE SERVER, from this folder:
#   ./setup.sh your-domain.example [name:/path/to/key.pub ...]
# Each name:key pair gets its own SSH login that may deploy and nothing else as root.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"

die() { echo "setup: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
# shellcheck disable=SC1091
. /etc/os-release
[ "$ID $VERSION_ID" = "ubuntu 24.04" ] || die "this script is for Ubuntu 24.04, not $ID $VERSION_ID"
[ "$(uname -m)" = x86_64 ] || die "this script is for x86_64"
domain="${1:-}"
[[ "$domain" =~ ^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || die "usage: ./setup.sh your-domain.example [name:key.pub ...]"
shift
for pair in "$@"; do
  [[ "$pair" =~ ^[a-z][a-z0-9_-]{0,30}:.+$ ]] || die "not a name:key.pub pair: $pair"
  ssh-keygen -l -f "${pair#*:}" >/dev/null 2>&1 || die "not a public key: ${pair#*:}"
  name="${pair%%:*}"
  [ "$name" != healthflow ] || die "healthflow is the app's own user"
  if id "$name" >/dev/null 2>&1 && [ "$(id -u "$name")" -lt 1000 ]; then
    die "$name is a system account"
  fi
done

# What this script cannot make up: the keys the demo data was encrypted with, and the
# keys of the AI and speech services.
env_file=/etc/healthflow/env
secrets="$here/secrets"
if [ ! -e "$env_file" ]; then
  [ -r "$secrets" ] || die "put the existing keys in $secrets first, see README.md"
  for name in DEMO_PHONE_ENCRYPTION_KEY DEMO_SESSION_SECRET LLM_PROVIDER SPEECH_PROVIDER; do
    grep -qE "^$name=." "$secrets" || die "$name is missing in $secrets"
  done
  # The file is read by both systemd and a shell, which treat other characters differently.
  if grep -qvE '^[A-Z][A-Z0-9_]*=[A-Za-z0-9_./:@,+=-]+$' "$secrets"; then
    die "$secrets has a line that is not a plain NAME=value"
  fi
# The app refuses sign-ins from an address that is not in APP_ORIGIN.
elif ! grep -qE "^APP_ORIGIN=(.*,)?https://${domain//./\\.}(,.*)?$" "$env_file"; then
  die "this server is set up for another address: first add https://$domain to APP_ORIGIN in $env_file, separated by a comma"
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl gnupg git openssl xz-utils ufw age sudo openssh-client \
  unattended-upgrades postgresql-common rsync libatomic1 fail2ban

# A build needs more memory than a small server has.
if [ -z "$(swapon --show --noheadings)" ]; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi

# People sign in with a password too, so an address that keeps guessing is shut out.
cat >/etc/fail2ban/jail.d/healthflow.local <<'JAIL'
[sshd]
enabled = true
backend = systemd
maxretry = 6
findtime = 10m
bantime = 30m
JAIL
systemctl enable fail2ban
systemctl restart fail2ban

# PostgreSQL 18 from the PostgreSQL project's own repository.
/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
apt-get install -y postgresql-18

# Caddy from its own repository.
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
  gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
  >/etc/apt/sources.list.d/caddy-stable.list
chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt-get update
apt-get install -y caddy

# Node 26, the version CI builds with, checked against the published checksum.
tmp="$(mktemp -d)"
curl -fsSL https://nodejs.org/dist/latest-v26.x/SHASUMS256.txt -o "$tmp/sums"
file="$(awk '/linux-x64\.tar\.xz$/ {print $2}' "$tmp/sums")"
curl -fsSL "https://nodejs.org/dist/latest-v26.x/$file" -o "$tmp/$file"
(cd "$tmp" && grep " $file\$" sums | sha256sum -c -)
tar -xJf "$tmp/$file" -C /usr/local --strip-components=1 --no-same-owner
rm -rf "$tmp"
/usr/local/bin/node --version >/dev/null || die "node does not run"

id healthflow >/dev/null 2>&1 || useradd --system --create-home --home-dir /var/lib/healthflow --shell /usr/sbin/nologin healthflow
# The top folder is root's, so the app user cannot swap what root works inside.
install -d -m 755 -o root -g root /srv/healthflow
install -d -m 755 -o healthflow -g healthflow /srv/healthflow/releases /srv/healthflow/repo
install -d -m 750 -o root -g root /etc/healthflow

install -m 755 "$here/deploy.sh" /usr/local/sbin/healthflow-deploy
install -m 755 "$here/backup.sh" /usr/local/sbin/healthflow-backup
install -m 755 "$here/restore.sh" /usr/local/sbin/healthflow-restore
install -m 644 "$here/healthflow.service" "$here/healthflow-backup.service" \
  "$here/healthflow-backup.timer" "$here/healthflow-demo-times.service" \
  "$here/healthflow-demo-times.timer" "$here/healthflow-audit-check.service" \
  "$here/healthflow-audit-check.timer" /etc/systemd/system/

# The settings file is written once: its keys must never change under existing data.
# NODE_ENV is in it because `npm run db:reset` empties a local database unless it is
# production, and here the local databases are the ones people use.
if [ ! -e "$env_file" ]; then
  password="$(openssl rand -hex 24)"
  (
    umask 077
    cat >"$env_file.part" <<SETTINGS
NODE_ENV=production
DATA_MODE=demo
APP_ORIGIN=https://$domain
DATABASE_URL=postgres://healthflow:$password@127.0.0.1:5432/healthflow
SESSION_SECRET=$(openssl rand -hex 32)
PHONE_ENCRYPTION_KEY=$(openssl rand -hex 32)
DEMO_DATABASE_URL=postgres://healthflow:$password@127.0.0.1:5432/healthflow_demo
SETTINGS
    cat "$secrets" >>"$env_file.part"
  )
  mv "$env_file.part" "$env_file"
fi

systemctl enable --now postgresql
password="$(sed -n 's#^DATABASE_URL=postgres://healthflow:\([^@]*\)@.*#\1#p' "$env_file")"
[ -n "$password" ] || die "no database password in $env_file"
# The statement goes over stdin so the password is not in the process list.
if [ "$(runuser -u postgres -- psql -tAc "select 1 from pg_roles where rolname='healthflow'")" != 1 ]; then
  echo "create role healthflow login password '$password'" | runuser -u postgres -- psql -q -v ON_ERROR_STOP=1
fi

sed "s/__DOMAIN__/$domain/" "$here/Caddyfile" >/etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile

getent group healthflow-deploy >/dev/null || groupadd healthflow-deploy
for pair in "$@"; do
  name="${pair%%:*}"
  id "$name" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$name"
  usermod -aG healthflow-deploy "$name"
  # As that user, so a link they planted cannot make root write somewhere else.
  # Added, not replaced: the login may already have a key that someone needs to get in.
  # shellcheck disable=SC2016
  runuser -u "$name" -- sh -c 'umask 077; home=$(getent passwd "$(id -un)" | cut -d: -f6)
    keys="$home/.ssh/authorized_keys"; key=$(cat)
    mkdir -p "$home/.ssh" && touch "$keys"
    grep -qxF -- "$key" "$keys" || printf "%s\n" "$key" >>"$keys"' <"${pair#*:}"
done
echo '%healthflow-deploy ALL=(root) NOPASSWD: /usr/local/sbin/healthflow-deploy' >/etc/sudoers.d/healthflow-deploy
chmod 440 /etc/sudoers.d/healthflow-deploy
visudo -cf /etc/sudoers.d/healthflow-deploy

# SSH stays open before the firewall turns on.
ufw allow OpenSSH 2>/dev/null || ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' \
  >/etc/apt/apt.conf.d/20auto-upgrades
# Ubuntu's defaults cover only Ubuntu's own archives.
cat >/etc/apt/apt.conf.d/52healthflow-upgrades <<'APT'
Unattended-Upgrade::Origins-Pattern {
  "site=apt.postgresql.org";
  "site=dl.cloudsmith.io";
};
APT

systemctl daemon-reload
systemctl enable healthflow.service
# Picks up a newer Node when setup is run again.
systemctl try-restart healthflow.service
systemctl enable --now healthflow-backup.timer healthflow-demo-times.timer \
  healthflow-audit-check.timer
systemctl reload caddy

echo
echo "Setup finished. Now:"
echo "  1. Copy $env_file into your password manager. Without PHONE_ENCRYPTION_KEY the data cannot be read."
echo "  2. Delete $secrets: its values are in $env_file now."
echo "  3. Make or restore the databases healthflow and healthflow_demo, see README.md."
echo "  4. Deploy: sudo healthflow-deploy"
