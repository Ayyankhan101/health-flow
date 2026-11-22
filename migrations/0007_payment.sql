-- Payment (Phase 5): the locked patient flow is booking -> AI draft ->
-- payment -> meeting, so a checkout opens only once the interview has
-- produced a report, and paying unlocks the meeting step. One payment per
-- appointment; the provider reference is unique because confirming looks the
-- checkout up by it. Amounts are minor units (paisa) so no money is ever
-- stored as a float.
create table if not exists payment (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointment (id) on delete cascade,
  amount_minor bigint not null,
  currency text not null,
  status text not null default 'pending',
  provider text not null,
  provider_reference text not null,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create unique index if not exists payment_appointment_unique
  on payment (appointment_id);

create unique index if not exists payment_provider_reference_unique
  on payment (provider_reference);
