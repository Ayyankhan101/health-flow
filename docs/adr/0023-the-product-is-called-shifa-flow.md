# 0023. The product is called Shifa Flow

Date: 2027-01-01. Until then it was called HealthFlow. That name was taken.

## Decision

- **Everything that people read says Shifa Flow**, two words, in Latin letters in all four languages: the logo, the page title, the texts in `src/i18n/app.ts` and the documents. `src/i18n/tests/product-name.test.ts` fails if the old name comes back under `src`.
- **Technical names keep `healthflow`.** These are the commands, services, folders, system user and databases on the server, the backup files, the Vercel address, the repository, the npm package, the browser setting `healthflow.read-questions` and the key label `healthflow-phone-v1`. Patients do not see them. Changing the key label would make every stored phone number unreadable, and changing a command, a folder or a database would break releases, backups and the way back.
- **Everybody is asked for permission again.** The consent text names the product, so `CONSENT_VERSION` is now `mvp-2027-01-01`, as [0021](./0021-consent-names-the-companies.md) requires for every change of the text.
- **Records of the past keep the old name.** The review sheets of `2026.10-pilot.1` and `2026.12-pilot.2` quote the texts as they were reviewed, and the comments in applied migrations stay as they were applied.

## Consequences

- Until a patient agrees again, a booked doctor sees only their own visits with them. The four fictional patients of the demo each have to press "I agree" in the profile once after the release.
- The descriptions of the systemd units change in the repository only. The server shows the old ones until `setup.sh` runs there again. Nothing depends on them.
- "Shifa" is part of the name of other health services in Pakistan, among them a hospital group with its own apps. Nobody has checked the trade mark register yet. Do that before real patients use the product.
