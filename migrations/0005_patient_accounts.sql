-- Patient accounts (ADR-0008): patients get their own login, separate from the
-- clinic-scoped `patient` row. Signup creates an account only; a `patient` row
-- is created later when a booking claims it (patient.clinic_id is NOT NULL, and
-- a patient may book at several clinics — so the link lives on patient.account_id).
create table if not exists patient_account (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  display_name text not null,
  password_hash text not null,
  email_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists patient_account_email_unique
  on patient_account (email);

-- Session tokens are stored hashed (same rule as doctor_session): a database
-- leak must not hand out live sessions.
create table if not exists patient_session (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references patient_account (id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists patient_session_token_unique
  on patient_session (token_hash);

create index if not exists patient_session_account_idx
  on patient_session (account_id);

-- E-mail verification codes: only the SHA-256 hash of the six-digit code is
-- stored, one live code per account (reissue consumes the previous), with an
-- expiry and an attempt cap so a guesser cannot brute-force it.
create table if not exists verification_code (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references patient_account (id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists verification_code_account_idx
  on verification_code (account_id);

-- The bridge from a login identity to clinic-scoped patient rows. Nullable:
-- signup creates no patient row, and clinic-created rows stay unlinked until
-- an account claims them. One account may own rows at several clinics, so no
-- unique constraint here.
alter table patient
  add column if not exists account_id uuid references patient_account (id) on delete set null;

create index if not exists patient_account_idx on patient (account_id);
