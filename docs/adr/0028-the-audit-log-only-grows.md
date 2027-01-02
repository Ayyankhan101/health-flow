# 0028. The audit log only grows, and a nightly check proves it

Date: 2027-01-02. Extends 0010 and corrects 0013.

## Context

Every entry of the audit log holds the hash of the one before it, so a changed entry can be noticed. But the database accepted such a change, and nothing except the tests ever looked at the chain. 0013 said that entries cannot be edited, which was not true.

## Decision

- **The database refuses to change, delete or empty the log** (migration 0019). A trigger does it once per statement, for every role. Only adding is possible.
- **One deliberate way past it, for tests and the local reset.** `despiteAuditRule` in `src/db/testing.ts` switches the trigger off for one transaction. The app does not use it.
- **Every night the server reads the whole log again** (`scripts/check-audit.ts`, `healthflow-audit-check.timer`), of the real and of the demo data, whichever the site shows. It finds entries that were changed, removed, moved or put in between.
- **It remembers the end of the log outside the database.** The chain holds no secret, so a log whose end was cut off, or that was computed again from the first entry, looks whole by itself. The check keeps the number and the hash of the last entry in `/var/lib/healthflow-audit`, and expects to find it again. It goes on doing so while a break waits for a person. The server's journal has the same line for every night.
- **One break does not hide the next.** The check goes on after a break. It fails every night until a person accepts that break by hand, and from then on reports only new ones. Accepting covers that place exactly as it stands: one more change there is a new break.
- **It also looks whether the database still refuses changes.** A backup from before migration 0019 comes back without the trigger. That cannot be accepted, only put right.
- **The administrator hears about it on the overview**, when there is a break, when the trigger is missing, when the check has not run for two days, or when it never ran. Each check adds an `audit.checked` entry with its result, and the overview reads the last one. The card asks them to tell the person who runs the server, because an administrator cannot solve it (0027).

## Not chosen

- **Another database role as the owner of the table.** The app's role could then not remove the trigger. It would need its own access rules for the app, a restored backup would lose it, and migrations of this table would need a superuser.
- **The result in `/api/health`.** That address is public, and it decides whether a release is healthy. A break in the log is no reason to go back to an older release.
- **E-mail or SMS.** There is no sender (0010).

## Limits

- **Somebody who controls the server can get around all of this.** They can remove the trigger, compute the chain again and change what the check remembers. What is left then are the backups, and copies of them off the server.
- The app's own database role owns the table, and the check runs as the app's own user on the server. Somebody who takes over the app could remove the trigger and change what the check remembers. That takes deliberate commands: no mistake or fault in the app does it. The lines in the journal stay, because that user cannot change them.
- What was added since the last check can be cut off without the next check noticing. After an end went missing, that holds until a person accepts it.
- Adding is allowed, so a false entry with a right hash is not noticed.
- The check reads every entry, every night. 100,000 entries took two seconds on a laptop, so this can wait until there are millions.
