# Doctor sessions are first-party, with no auth vendor

Status: accepted

Doctors are provisioned by the clinic admin and sign in with email and password. Sessions are rows in Postgres keyed by a SHA-256 hash of a random 32-byte cookie value, expire after 12 hours, and are revoked on sign-out; passwords are hashed with scrypt from Node's standard library. A hosted auth vendor was rejected for the pilot: there are a handful of accounts, all created by the clinic, and adding an identity provider adds a third-party processor of staff data and a contract review for no capability the pilot needs.

## Consequences

The team owns password reset, lockout and MFA; MFA must be added before any multi-clinic rollout, and the session table is the single place to revoke access.
