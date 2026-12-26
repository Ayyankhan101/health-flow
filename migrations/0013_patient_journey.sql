-- The patient journey (ADR-0012): verified contact, payment before the doctor
-- receives anything, and the lifelong medical log.

-- A person proves they can read the code sent to their e-mail address or mobile
-- number. Accounts that exist already are treated as verified so nobody is
-- locked out by this migration; doctors and admins are not asked.
alter table user_account add column verified_at timestamptz;
update user_account set verified_at = created_at;

create table contact_verification (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references user_account(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index contact_verification_user_idx on contact_verification (user_id, created_at desc);

-- One checkout per appointment. Amounts are minor units (paisa), never floats.
-- `appointment.paid_at` is what opens the patient's report to the doctor.
alter table appointment add column paid_at timestamptz;
-- Visits booked before payment existed are treated as paid, so their doctors keep access.
update appointment set paid_at = created_at;

create table payment (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointment(id) on delete cascade,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  provider text not null,
  provider_reference text not null,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create unique index payment_appointment_key on payment (appointment_id);
create unique index payment_provider_reference_key on payment (provider_reference);

-- Same rule as 0012: hosted Postgres publishes the public schema over a REST
-- API, so new tables ship with row level security and no policies.
alter table contact_verification enable row level security;
alter table payment enable row level security;
