-- SRS First MVP (ADR-0010). The clinic-owned, invitation-based pilot tables are
-- moved aside rather than dropped, so applying this to a database that already
-- holds pilot data destroys nothing. Drop schema legacy_mvp by hand once that
-- data is no longer needed.

create schema if not exists legacy_mvp;

alter table clinic set schema legacy_mvp;
alter table doctor set schema legacy_mvp;
alter table doctor_session set schema legacy_mvp;
alter table patient set schema legacy_mvp;
alter table patient_account set schema legacy_mvp;
alter table patient_session set schema legacy_mvp;
alter table verification_code set schema legacy_mvp;
alter table appointment set schema legacy_mvp;
alter table payment set schema legacy_mvp;
alter table interview_session set schema legacy_mvp;
alter table consent_record set schema legacy_mvp;
alter table invitation set schema legacy_mvp;
alter table utterance set schema legacy_mvp;
alter table slot_value set schema legacy_mvp;
alter table red_flag_event set schema legacy_mvp;
alter table report set schema legacy_mvp;
alter table report_item set schema legacy_mvp;
alter table report_revision set schema legacy_mvp;
alter table audit_event set schema legacy_mvp;
alter table retention_run set schema legacy_mvp;

-- One identity per person, with one role.
create table user_account (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('patient', 'doctor', 'admin')),
  full_name text not null,
  email text,
  mobile text,
  password_hash text not null,
  locale text not null default 'en' check (locale in ('en', 'ur', 'roman_ur', 'ps')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (email is not null or mobile is not null)
);
create unique index user_account_email_unique on user_account (email) where email is not null;
create unique index user_account_mobile_unique on user_account (mobile) where mobile is not null;

create table user_session (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references user_account(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index user_session_user_idx on user_session (user_id);

create table patient_profile (
  user_id uuid primary key references user_account(id) on delete cascade,
  date_of_birth date,
  gender text check (gender in ('female', 'male', 'other', 'undisclosed')),
  known_conditions_cipher text
);

create table doctor_profile (
  user_id uuid primary key references user_account(id) on delete cascade,
  specialty text not null,
  city text not null,
  gender text not null default 'undisclosed'
    check (gender in ('female', 'male', 'other', 'undisclosed')),
  qualifications text not null,
  registration_number text not null unique,
  languages text not null,
  years_experience integer not null default 0 check (years_experience between 0 and 70),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'suspended')),
  decided_at timestamptz,
  decided_by uuid references user_account(id) on delete set null
);

create table doctor_document (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references user_account(id) on delete cascade,
  filename text not null,
  content_type text not null,
  size_bytes integer not null,
  content_cipher text not null,
  uploaded_at timestamptz not null default now()
);
create index doctor_document_doctor_idx on doctor_document (doctor_id);

-- "Availability slot" is a bookable time; "slot" alone still means a piece of
-- reported history.
create table availability_slot (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references user_account(id) on delete cascade,
  starts_at timestamptz not null,
  duration_minutes integer not null default 30 check (duration_minutes between 10 and 120),
  created_at timestamptz not null default now()
);
create unique index availability_slot_doctor_time_unique on availability_slot (doctor_id, starts_at);

create table consent_record (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references user_account(id) on delete cascade,
  consent_version text not null,
  locale text not null,
  ip_hash text,
  user_agent_hash text,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz
);
create index consent_record_patient_idx on consent_record (patient_id);

create table symptom_submission (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references user_account(id) on delete cascade,
  consent_record_id uuid not null references consent_record(id) on delete restrict,
  template_id text not null,
  locale text not null check (locale in ('en', 'ur', 'roman_ur', 'ps')),
  status text not null default 'in_progress'
    check (status in ('in_progress', 'ready', 'submitted', 'discarded')),
  current_question_id text,
  asked_question_ids jsonb not null default '[]'::jsonb,
  red_flag_rule_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index symptom_submission_patient_idx on symptom_submission (patient_id);
create unique index symptom_submission_one_draft on symptom_submission (patient_id)
  where status in ('in_progress', 'ready');

create table utterance (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references symptom_submission(id) on delete cascade,
  consent_record_id uuid not null references consent_record(id) on delete restrict,
  seq integer not null,
  text_cipher text not null,
  locale text not null,
  question_id text,
  created_at timestamptz not null default now()
);
create unique index utterance_submission_seq_unique on utterance (submission_id, seq);

create table slot_value (
  submission_id uuid not null references symptom_submission(id) on delete cascade,
  slot_key text not null,
  status text not null check (status in ('provided', 'not_provided')),
  answer_cipher text not null,
  source_utterance_id uuid references utterance(id) on delete restrict,
  primary key (submission_id, slot_key)
);

-- Append-only: the AI draft, what the patient submitted and every doctor review.
create table report_version (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references symptom_submission(id) on delete cascade,
  version integer not null,
  kind text not null check (kind in ('ai', 'patient', 'doctor')),
  author_id uuid references user_account(id) on delete set null,
  content_cipher text not null,
  created_at timestamptz not null default now(),
  unique (submission_id, version)
);

create table appointment (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references user_account(id) on delete cascade,
  doctor_id uuid not null references user_account(id) on delete cascade,
  submission_id uuid references symptom_submission(id) on delete set null,
  starts_at timestamptz not null,
  duration_minutes integer not null,
  status text not null default 'confirmed'
    check (status in ('confirmed', 'completed', 'cancelled', 'missed')),
  reviewed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- No double booking, for the doctor or for the patient.
create unique index appointment_doctor_time_unique on appointment (doctor_id, starts_at)
  where status in ('confirmed', 'completed');
create unique index appointment_patient_time_unique on appointment (patient_id, starts_at)
  where status = 'confirmed';
create unique index appointment_submission_unique on appointment (submission_id)
  where status in ('confirmed', 'completed');

-- Issued notes and prescriptions are never updated: a correction is a new row.
create table consultation_note (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointment(id) on delete cascade,
  version integer not null,
  author_id uuid not null references user_account(id) on delete restrict,
  content_cipher text not null,
  created_at timestamptz not null default now(),
  unique (appointment_id, version)
);

create table prescription (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointment(id) on delete cascade,
  version integer not null,
  doctor_id uuid not null references user_account(id) on delete restrict,
  content_cipher text not null,
  created_at timestamptz not null default now(),
  unique (appointment_id, version)
);

create table notification (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references user_account(id) on delete cascade,
  kind text not null,
  appointment_id uuid references appointment(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notification_user_idx on notification (user_id, created_at);

-- WebRTC signalling between the two parties of one appointment.
create table call_signal (
  id bigserial primary key,
  appointment_id uuid not null references appointment(id) on delete cascade,
  sender_id uuid not null references user_account(id) on delete cascade,
  kind text not null check (kind in ('join', 'offer', 'answer', 'ice', 'leave')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index call_signal_appointment_idx on call_signal (appointment_id, id);

create table audit_event (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null check (actor_type in ('doctor', 'patient', 'admin', 'system')),
  actor_id text,
  action text not null,
  subject_type text,
  subject_id text,
  metadata jsonb not null default '{}'::jsonb,
  prev_hash text,
  hash text not null,
  seq bigserial not null,
  created_at timestamptz not null default now()
);
-- Index names stay with the moved table, so these need new names.
create index mvp_audit_event_created_idx on audit_event (created_at);
create index mvp_audit_event_seq_idx on audit_event (seq);
create index mvp_audit_event_subject_idx on audit_event (subject_type, subject_id);
