<p align="center"><img src="../../public/img/logo-round.webp" alt="Shifa Flow" width="200"></p>

# Running Shifa Flow on a Hostinger VPS

One server holds the app, PostgreSQL 18 and HTTPS (Caddy). See
[ADR-0015](../../docs/adr/0015-hostinger-vps.md). Replace `example.com`,
`SERVER_IP` and the names below with your own, and keep them out of this repository.

The server holds two databases: `healthflow` with the real data and `healthflow_demo`
with invented people. `DATA_MODE` in the settings file says which one the site shows.
It starts as `demo`. Leave it there until translations and consent text are reviewed.

**Not included:** a relay for video calls. Cloudflare's needs two settings and nothing on
the server, see [ADR-0025](../../docs/adr/0025-cloudflare-relays-video-calls.md). On the
first server the firewall lets TURN through (3478, 5349, UDP 49152 to 49252), with nothing
behind it; `setup.sh` does not open those. The scripts set up no monitoring either: GitHub
asks the site every 30 minutes, see [Monitoring](../../docs/deployment.md#monitoring).

## Before you start

- A VPS with **Ubuntu 24.04** (x86_64). KVM 2 leaves room to build while the app runs.
- A domain or subdomain with an `A` record pointing to the server. HTTPS needs it.
  If the record also has an `AAAA` (IPv6) entry, it must point to the same server.
  The free name Hostinger gives the server (`srv….hstgr.cloud`) works too.
- One SSH public key from each person who will deploy.
- A file `secrets` with the keys that exist already, one plain `NAME=value` per line:
  `DEMO_PHONE_ENCRYPTION_KEY`, `DEMO_SESSION_SECRET`, `LLM_PROVIDER`, `SPEECH_PROVIDER`
  and the keys those two services need. The demo data can only be read with the demo key
  it was written with, so never make a new one for it. Git ignores a file of this name.

## 1. Set up the server (once)

```sh
ssh root@SERVER_IP mkdir -p -m 700 /root/setup
scp -r deploy/hostinger alice.pub bob.pub root@SERVER_IP:/root/setup/
scp secrets root@SERVER_IP:/root/setup/hostinger/secrets
ssh root@SERVER_IP
cd /root/setup/hostinger
./setup.sh example.com alice:/root/setup/alice.pub bob:/root/setup/bob.pub
rm secrets
```

A name that exists on the server already keeps its login and its other keys.

Then **copy `/etc/healthflow/env` into a password manager**. It holds the database
password and all keys. Without `PHONE_ENCRYPTION_KEY` the stored reports, notes
and documents cannot be read, and a database backup does not contain it.

## 2. Make the two databases (once)

Either empty ones:

```sh
runuser -u postgres -- createdb --owner=healthflow healthflow
runuser -u postgres -- createdb --owner=healthflow healthflow_demo
```

or copies of existing ones, from dumps made with `scripts/backup.sh`:

```sh
healthflow-restore real.dump healthflow
healthflow-restore demo.dump healthflow_demo
```

`healthflow-restore` also takes a dump from Supabase. It refuses a name that exists.
Count the rows of every table on both sides before you trust a copy, as the
`healthflow` user: row level security hides the rows from everybody else but the
superuser. Delete the dumps afterwards. For a newer copy later, restore under a new name
and point the settings at it, as described under Backups.

Contact details in an older copy may still be plain text. After the first deploy, look
with `npm run db:seal`, which only counts, and encrypt with `npm run db:seal -- --yes`.
Do that only to the copy on this server, never to the database another site still uses:
the keys differ. `DATA_MODE=real` or `DATA_MODE=demo` in front chooses the database.

## 3. Deploy

```sh
ssh alice@SERVER_IP sudo healthflow-deploy             # latest main
ssh alice@SERVER_IP sudo healthflow-deploy <commit>    # a specific commit of main
```

The server reads the repository without a login, so this works only while it is
public. A private repository needs a read-only deploy key.

It builds in a new folder, backs up and migrates both databases, switches over and
checks `/api/health`, which must also name the `DATA_MODE` of the settings file. If the
new release is unhealthy it goes back to the previous one.
**Migrations are not undone**, so an older release must still work with the newer schema.

For a new real database, create the administrator, as root on the server:

```sh
cd /srv/healthflow/current
set -a; . /etc/healthflow/env; set +a
read -rsp 'Admin password: ' ADMIN_PASSWORD; export ADMIN_PASSWORD
ADMIN_NAME='Your Name' ADMIN_EMAIL='you@example.com' \
  runuser -u healthflow -- env HOME=/var/lib/healthflow DATA_MODE=real npm run admin:create
```

## Signing in to the server

Signing in with a password stays on, so use a long one that is used nowhere else
(`passwd` changes it). An address that fails six times in ten minutes is shut out for
half an hour. `fail2ban-client status sshd` lists those, and
`fail2ban-client set sshd unbanip ADDRESS` lets one in again.

## Backups

A dump of each database is taken daily and before every deploy, and kept 14 days in
`/var/backups/healthflow`. That is on the same disk as the database, so copy it away:

1. On your own computer: `age-keygen -pq=false -o healthflow-backup.key` (an older `age`
   does not know `-pq=false`: leave it out). Keep that file safe. Ubuntu 24.04 cannot use
   the newer kind of key, and with one in place every backup and deploy fails.
2. Put the printed public key in `/etc/healthflow/backup.pub` on the server.
3. Pull the encrypted copies regularly:
   `rsync -a alice@SERVER_IP:/var/backups/healthflow/outbox/ ~/HealthflowBackups/`

Restore into a new database, never over the live one:

```sh
sudo healthflow-restore /var/backups/healthflow/healthflow-<time>.dump healthflow_restored
```

To use it, change the database name in `DATABASE_URL` (or `DEMO_DATABASE_URL`) in
`/etc/healthflow/env` and run `sudo systemctl restart healthflow`. Later backups follow
that name. For an `.age` copy, decrypt it first with `age -d -i healthflow-backup.key`.

A backup from an older release also needs the migrations since then. Run them before the
restart, as root, for the real data as it stands here or with `"$DEMO_DATABASE_URL"`:

```sh
cd /srv/healthflow/current
set -a; . /etc/healthflow/env; set +a
DATABASE_URL="$DATABASE_URL" \
  runuser -u healthflow -- env HOME=/var/lib/healthflow npm run db:migrate
```

## Settings

Edit `/etc/healthflow/env` as root, one `NAME=value` per line, without quotes or
spaces in values, then `sudo systemctl restart healthflow`. The variables are listed
in [docs/deployment.md](../../docs/deployment.md). Never change
`PHONE_ENCRYPTION_KEY` or `DEMO_PHONE_ENCRYPTION_KEY` once there is data, and never
remove `NODE_ENV=production`: without it `npm run db:reset` would empty the database.

To change the data the site shows, set `DATA_MODE` to `real` or `demo` and restart.
`curl -s http://127.0.0.1:3055/api/health` says which one is on.

## Open times of the demo doctors

Every night `healthflow-demo-times.timer` gives each demo doctor six times on every one of
the next 30 days that has none, so the demo never ends in "No open times". It does nothing
while `DATA_MODE` is `real`. A doctor who removes every time of a day finds that day filled
again the next morning.

```sh
systemctl start healthflow-demo-times.service       # now, instead of tonight
journalctl -u healthflow-demo-times -n 20           # what it added
systemctl disable --now healthflow-demo-times.timer # stop it
```

## The check of the audit log

The audit log keeps who opened or changed something. The database refuses to change or
delete its entries. Every night `healthflow-audit-check.timer` also reads the whole log,
of the real and of the demo data, and fails when an entry was changed or removed, or when
the end of the log is gone. It fails as well when the database no longer refuses changes.
The administrator's overview then says so, and also when the check has not run for two
days.

```sh
systemctl start healthflow-audit-check.service       # now, instead of tonight
journalctl -u healthflow-audit-check -n 20           # what it found
```

Each line names the database, the number of entries, and the number and hash of the last
one. `/var/lib/healthflow-audit` keeps that last one for the next night.

**When it reports a break**, the log is no longer what the app wrote. First find out why:
compare the entries around that number with a backup from before. Do not repair the log.
Once the reason is known, tell the check to take the log as it is now, with the name of
the database in the first line:

```sh
touch /var/lib/healthflow-audit/healthflow_demo.accept
systemctl start healthflow-audit-check.service
```

That one run takes everything it finds, and prints it, so read its lines. If it fails, for
example because the database is down, create the file again. Afterwards the check stays
quiet about that break and still reports the next one. The same is needed
after a backup was restored under a name that was used before. A new name starts as a
first check.

**When it says that the database does not refuse changes**, the database most likely comes
from an older backup: run the migrations, as described under Backups.

On a server that was set up before this check existed, install it without running
`setup.sh` again. Copy the two files from your own computer: the app's user can write in
`/srv/healthflow`, so root takes nothing from there.

```sh
ssh root@SERVER_IP mkdir -p -m 700 /root/setup/hostinger
scp deploy/hostinger/healthflow-audit-check.* root@SERVER_IP:/root/setup/hostinger/
ssh root@SERVER_IP
cd /root/setup/hostinger
install -m 644 healthflow-audit-check.service healthflow-audit-check.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now healthflow-audit-check.timer
systemctl start healthflow-audit-check.service
```

## Updates

Ubuntu, PostgreSQL and Caddy security updates install by themselves. **Node does not.**
Once a month, run `setup.sh` again with the same address (it installs the newest Node 26
and restarts the app), and reboot when `/var/run/reboot-required` exists.

A deploy writes to `/var/log/healthflow-deploy.log`. It is meant to carry on if your
SSH connection drops, which has only been tried by closing its output.

## When something is wrong

```sh
systemctl status healthflow
journalctl -u healthflow -n 100
journalctl -u caddy -n 100
curl -s http://127.0.0.1:3055/api/health
```

## Changing these scripts

The server runs the copies installed by `setup.sh`, so run `setup.sh` again after
changing one. It does not rewrite `/etc/healthflow/env`. Test `deploy.sh`, `backup.sh`
and `restore.sh` with `deploy/hostinger/test.sh`, on Linux and as an ordinary user.
