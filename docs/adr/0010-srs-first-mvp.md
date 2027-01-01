# 0010. The SRS First MVP replaces the invitation-based pilot

Date: 2026-12-17. Supersedes 0003, 0008 and 0009. Amends 0007 and 0004. Verification and prepayment were later added back as optional steps by [0012](./0012-patient-journey.md).

## Decision

The product is now a direct patient-to-doctor service: patients register, run an AI intake, book a verified doctor, consult by video and keep the outcome. Clinics, invitations, e-mail verification codes, prepayment and retention sweeps are removed.

- **Accounts**: one `user_account` table with a role of patient, doctor or admin, and one session cookie. A patient registers with an e-mail address or a mobile number. Nothing is verified by e-mail or SMS in this MVP.
- **Sessions**: end after 30 minutes without a request and after 12 hours at most (SRS NFR).
- **Consent**: the invariant from 0003 is kept. No utterance exists without a consent record, and withdrawal blocks further AI processing.
- **Intake**: the patient describes the problem once; every slot the description supports is extracted, and only the missing ones are asked (amends 0004, which allowed extraction only for the question just asked). The quote guard stays.
- **Video**: WebRTC between the two browsers, with signalling stored in Postgres. A relay must be configured before use outside one network; see 0025.
- **Data**: the pilot tables are moved to schema `legacy_mvp` by migration 0011, not dropped.

## Consequences

- Without verification codes, nobody has proved they own the address or number they registered with. Add verification before password reset or outside messaging is built.
- Admin accounts are created from the server's command line, never through the web.
