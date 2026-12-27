# Running HealthFlow on a Hostinger VPS

One server holds the app, PostgreSQL 18 and HTTPS (Caddy). See
[ADR-0013](../../docs/adr/0013-hostinger-vps.md). Replace `example.com`,
`SERVER_IP` and the names below with your own, and keep them out of this repository.

**Not included yet:** a TURN server for video calls, uptime monitoring, and copying
data from Supabase. Use test data only until translations and consent text are reviewed.

## Before you start

- A VPS with **Ubuntu 24.04** (x86_64). KVM 2 leaves room to build while the app runs.
- A domain or subdomain with an `A` record pointing to the server. HTTPS needs it.
  If the record also has an `AAAA` (IPv6) entry, it must point to the same server.
- One SSH public key from each person who will deploy.

## 1. Set up the server (once)

```sh
scp -r deploy/hostinger alice.pub bob.pub root@SERVER_IP:/root/setup/
ssh root@SERVER_IP
cd /root/setup/hostinger
./setup.sh example.com alice:/root/setup/alice.pub bob:/root/setup/bob.pub
```

Then **copy `/etc/healthflow/env` into a password manager**. It holds the database
password and the two keys. Without `PHONE_ENCRYPTION_KEY` the stored reports, notes
and documents cannot be read, and a database backup does not contain it.

## 2. Deploy

```sh
ssh alice@SERVER_IP sudo healthflow-deploy             # latest main
ssh alice@SERVER_IP sudo healthflow-deploy <commit>    # a specific commit of main
```

The server reads the repository without a login, so this works only while it is
public. A private repository needs a read-only deploy key.

It builds in a new folder, takes a backup, migrates, switches over and checks
`/api/health`. If the new release is unhealthy it goes back to the previous one.
**Migrations are not undone**, so an older release must still work with the newer schema.

Then create the administrator, as root on the server:

```sh
cd /srv/healthflow/current
set -a; . /etc/healthflow/env; set +a
read -rsp 'Admin password: ' ADMIN_PASSWORD; export ADMIN_PASSWORD
ADMIN_NAME='Your Name' ADMIN_EMAIL='you@example.com' \
  runuser -u healthflow -- env HOME=/var/lib/healthflow npm run admin:create
```

## 3. Turn off password sign-in

First check in a **second terminal** that `ssh root@SERVER_IP` works with your key.
Then on the server:

```sh
echo 'PasswordAuthentication no' >/etc/ssh/sshd_config.d/00-healthflow.conf
sshd -t && systemctl reload ssh
sshd -T | grep -i '^passwordauthentication'   # must say no
```

## Backups

A dump is taken daily and before every deploy, and kept 14 days in
`/var/backups/healthflow`. That is on the same disk as the database, so copy it away:

1. On your own computer: `age-keygen -o healthflow-backup.key`. Keep that file safe.
2. Put the printed public key in `/etc/healthflow/backup.pub` on the server.
3. Pull the encrypted copies regularly:
   `rsync -a alice@SERVER_IP:/var/backups/healthflow/outbox/ ~/HealthflowBackups/`

Restore into a new database, never over the live one:

```sh
sudo healthflow-restore /var/backups/healthflow/healthflow-<time>.dump healthflow_restored
```

To use it, change the database name in `DATABASE_URL` in `/etc/healthflow/env` and
run `sudo systemctl restart healthflow`. Later backups follow that name. For an `.age` copy, decrypt it first with
`age -d -i healthflow-backup.key`.

## Settings

Edit `/etc/healthflow/env` as root, one `NAME=value` per line, without quotes or
spaces in values, then `sudo systemctl restart healthflow`. The variables are listed
in [docs/deployment.md](../../docs/deployment.md). Never change
`PHONE_ENCRYPTION_KEY` once there is data.

## Updates

Ubuntu, PostgreSQL and Caddy security updates install by themselves. **Node does not.**
Once a month, run `setup.sh` again (it installs the newest Node 26 and restarts the app),
and reboot when `/var/run/reboot-required` exists.

A deploy writes to `/var/log/healthflow-deploy.log`. It is meant to carry on if your
SSH connection drops, which has only been tried by closing its output: check it on the
real server.

## When something is wrong

```sh
systemctl status healthflow
journalctl -u healthflow -n 100
journalctl -u caddy -n 100
curl -s http://127.0.0.1:3055/api/health
```

## Changing these scripts

The server runs the copies installed by `setup.sh`, so run `setup.sh` again after
changing one. It does not rewrite `/etc/healthflow/env`. Test `deploy.sh` with
`deploy/hostinger/test.sh`.
