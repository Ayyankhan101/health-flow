-- The questions a doctor asks their own patients, when these are not the standard ones
-- of the field (ADR-0018). No row means the standard ones.
create table doctor_question_set (
  doctor_id  uuid primary key references user_account (id) on delete cascade,
  questions  jsonb not null,
  updated_at timestamptz not null default now()
);
alter table doctor_question_set enable row level security;

-- The questions this intake began with, when its doctor had their own. A copy, so that a
-- later change of the list changes nothing in an open intake or a sent report.
alter table symptom_submission add column questions jsonb;
