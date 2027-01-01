-- Papers from earlier doctor visits, added by the patient: reports, prescriptions
-- (ADR-0026). They belong to the patient, not to one visit. The name and the content
-- are sealed by the app.
create table patient_file (
  id           uuid primary key default gen_random_uuid(),
  patient_id   uuid not null references user_account (id) on delete cascade,
  name         text not null,
  content_type text not null
    check (content_type in ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes   integer not null check (size_bytes > 0),
  content      bytea not null,
  uploaded_at  timestamptz not null default now()
);
create index patient_file_patient_idx on patient_file (patient_id);
-- Encrypted bytes do not get smaller, so Postgres need not try.
alter table patient_file alter column content set storage external;
alter table patient_file enable row level security;
