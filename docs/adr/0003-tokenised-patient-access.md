# Patients reach an interview through a single-use invitation, not an account

Status: superseded by [ADR-0008](./0008-patient-accounts.md) — patients now also have accounts for the dashboard. The invitation flow itself is unchanged and still governs interview access.

Patients are not users of the system. A clinic creates an appointment and issues an invitation: a signed token bound to one interview session, single use, expiring after 72 hours. The token grants exactly the right to complete that interview and nothing else; there is no patient login, profile or history to breach. Accounts were rejected because a patient who uses the service once will not manage a password, and because a patient account would accumulate cross-clinic data the pilot does not need.

## Consequences

The invitation is the only patient credential, so its token is treated as a secret: hashed at rest, compared in constant time, invalidated on completion, and rate limited per IP.
