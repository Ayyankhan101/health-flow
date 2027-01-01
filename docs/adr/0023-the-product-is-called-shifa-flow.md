# 0023. The product is called Shifa Flow

Date: 2027-01-01. Until then it was called HealthFlow, a name that others already use.

## Decision

- **Everything that people read says Shifa Flow**, two words, in Latin letters in all four languages: the logo, the page title, the texts in `src/i18n/app.ts` and the documents. `src/i18n/tests/product-name.test.ts` fails if the old name comes back in the code or the styles under `src`. It does not read the documents and scripts, so search those when an older branch is merged.
- **Technical names keep `healthflow`.** These are the commands, services, folders, system user and databases on the server, the backup files and the folder `HealthflowBackups` that receives their copies, the old Vercel address, the repository, the npm package, the browser setting `healthflow.read-questions` and the key label `healthflow-phone-v1`. Patients do not see them, except the old address if they still use a link to it. The key label is part of the one key that encrypts phone numbers, the patients' words and the reports, and that finds an account at sign-in. Changing it would make all of them unreadable and would stop every sign-in. Changing a command, a folder or a database would break releases, backups and the way back.
- **Everybody is asked for permission again.** The consent text names the product, so `CONSENT_VERSION` is now `mvp-2027-01-01`, as [0021](./0021-consent-names-the-companies.md) requires for every change of the text.
- **Records of the past keep the old name.** The review sheets of `2026.10-pilot.1` and `2026.12-pilot.2` quote the texts as they were reviewed, and the comments in applied migrations stay as they were applied.

## Consequences

- Until a patient agrees again, a booked doctor sees only their own visits with them. After the release this holds for every demo patient too: each one is asked again the first time that it is used, in the intake or in the profile.
- The descriptions of the systemd units change in the repository only. The server shows the old ones until `setup.sh` runs there again, or the install script of the voice service or the network watchdog for those two. Nothing depends on them.
- "Shifa" is part of the name of other health services in Pakistan, among them a hospital group with its own apps. Check the trade mark register before real patients use the product.
