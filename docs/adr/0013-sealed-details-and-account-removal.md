# 0013. Personal details are sealed, and a patient can remove their account

Date: 2026-12-27. Amends 0010 (what is encrypted, what an admin sees).

## Decision

Answers, reports, notes, prescriptions and doctors' documents were already encrypted. Names, contacts and a few other details were not. From the first sign-in until the account is removed, everything that identifies a patient or describes their health is now encrypted before it reaches the database.

- **Sealed columns.** A patient's name, e-mail, mobile, date of birth and gender, a doctor's e-mail and mobile, the red flag rule that fired, and the network addresses exchanged during a call. The schema seals and opens them (`src/db/sealed.ts`), so application code reads and writes plain values. Short values are filled up to one length first, because a gender or a red flag rule could otherwise be told by its length. A doctor's name stays readable: it is public and searched by the database.
- **Finding an account.** Encryption gives a different result every time, so the database cannot compare a sealed column. Sign-in and the duplicate check use a keyed hash of the contact (`email_index`, `mobile_index`). It comes from the encryption key, so changing `SESSION_SECRET` signs people out but does not lock them out.
- **Who sees what.** A patient sees their own records. A doctor sees a patient's report and completed appointments only while holding an appointment with that patient, as in 0012 and, for other doctors' visits and the files a patient adds, 0020 and [0026](./0026-patients-add-files-from-earlier-visits.md). An admin sees accounts, appointment times and status, never clinical content, and a patient's contact only in masked form. An admin can still search by a complete e-mail address or mobile number.
- **Removing an account.** A patient removes their own account with their password. It deletes the profile, answers, reports, files, appointments, consultation notes, prescriptions, payments, consent records, sessions and notices for good. Doctors with a coming appointment, or one under way, are told. The audit trail keeps that an account was removed, under an id that no longer leads to a person. Deactivation by an admin stays separate: it stops sign-in and cancels coming appointments but deletes nothing.

## Consequences

- **The key matters more.** Losing `PHONE_ENCRYPTION_KEY` now loses every contact as well as the clinical text, and nobody can sign in. It is not inside a database backup. Keep it somewhere else that is safe.
- **Changing the key, or the way a contact is normalised, means rebuilding both index columns.** There is no tool for that yet.
- **There is no way back to an older release** once this one is live. An older release cannot find an account written since, and it erases a sealed red flag when the patient answers the next question. Restore a backup together with the older code, or fix forward. The order of work is in [deployment.md](../deployment.md).
- **Encryption at rest protects a stolen database or backup.** It does not protect against somebody who holds the key or controls the server.
- **An admin's search for a patient is encrypted in the page address,** because an address reaches the browser history and the host's request log.
- **Sign-in attempts are counted under a keyed hash of the contact** and forgotten after a day, so a removed patient leaves nothing there either.
- **Audit events written before this release still name the red flag rule.** They stay as they were written. Until 2 January 2027 this record said that the chain of hashes makes editing them impossible, which was wrong: the chain only shows that an entry was edited. Since [0028](./0028-the-audit-log-only-grows.md) the database refuses the change and a nightly check looks at the chain.
- **Removal deletes the doctor's notes and prescriptions too.** Doctors may have a legal duty to keep records. Get advice on that before real patients use the site.
- **A patient who forgot their password cannot remove the account,** because there is no password reset until an e-mail or SMS sender exists.
- **Backups made before a removal still hold the removed person,** encrypted. Delete old backups on a schedule.
