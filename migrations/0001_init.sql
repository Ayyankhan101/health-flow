-- Healthflow pilot schema. Plain SQL so it applies unchanged to Neon.

create table if not exists clinic (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  retention_audio_days integer not null default 7,
  retention_transcript_days integer not null default 30,
  retention_report_days integer not null default 90,
  pashto_voice_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists doctor (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinic(id) on delete cascade,
  email text not null,
  password_hash text not null,
  display_name text not null,
  role text not null default 'doctor' check (role in ('doctor', 'admin')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists doctor_email_unique on doctor (email);

create table if not exists doctor_session (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references doctor(id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists doctor_session_token_unique on doctor_session (token_hash);
create index if not exists doctor_session_doctor_idx on doctor_session (doctor_id);

create table if not exists patient (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinic(id) on delete cascade,
  first_name text not null,
  phone_cipher text,
  sex text check (sex in ('female', 'male', 'other', 'undisclosed')),
  birth_year integer,
  created_at timestamptz not null default now()
);

create table if not exists appointment (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinic(id) on delete cascade,
  doctor_id uuid not null references doctor(id) on delete cascade,
  patient_id uuid not null references patient(id) on delete cascade,
  scheduled_for timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'cancelled', 'no_show')),
  created_at timestamptz not null default now()
);
create index if not exists appointment_clinic_time_idx on appointment (clinic_id, scheduled_for);

create table if not exists interview_session (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointment(id) on delete cascade,
  template_id text not null,
  locale text not null default 'en' check (locale in ('en', 'ur', 'roman_ur', 'ps')),
  status text not null default 'invited'
    check (status in ('invited', 'consented', 'in_progress', 'completed', 'abandoned', 'escalated')),
  current_question_id text,
  red_flag_rule_id text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists interview_session_appointment_unique
  on interview_session (appointment_id);

create table if not exists consent_record (
  id uuid primary key default gen_random_uuid(),
  interview_session_id uuid not null references interview_session(id) on delete cascade,
  consent_version text not null,
  locale text not null,
  granted_at timestamptz not null default now(),
  ip_hash text,
  user_agent_hash text
);
create unique index if not exists consent_record_session_unique
  on consent_record (interview_session_id);

create table if not exists invitation (
  id uuid primary key default gen_random_uuid(),
  interview_session_id uuid not null references interview_session(id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists invitation_token_unique on invitation (token_hash);

create table if not exists utterance (
  id uuid primary key default gen_random_uuid(),
  interview_session_id uuid not null references interview_session(id) on delete cascade,
  consent_record_id uuid not null references consent_record(id) on delete restrict,
  seq integer not null,
  role text not null default 'patient' check (role in ('patient', 'system')),
  text text not null,
  locale text not null,
  audio_key text,
  audio_expires_at timestamptz,
  question_id text,
  created_at timestamptz not null default now()
);
create unique index if not exists utterance_session_seq_unique
  on utterance (interview_session_id, seq);
create index if not exists utterance_session_idx on utterance (interview_session_id);

create table if not exists slot_value (
  id uuid primary key default gen_random_uuid(),
  interview_session_id uuid not null references interview_session(id) on delete cascade,
  slot_key text not null,
  value jsonb not null,
  status text not null default 'provided' check (status in ('provided', 'not_provided')),
  source_utterance_id uuid not null references utterance(id) on delete restrict,
  confidence numeric,
  created_at timestamptz not null default now()
);
create unique index if not exists slot_value_session_slot_unique
  on slot_value (interview_session_id, slot_key);

create table if not exists red_flag_event (
  id uuid primary key default gen_random_uuid(),
  interview_session_id uuid not null references interview_session(id) on delete cascade,
  rule_id text not null,
  severity text not null check (severity in ('emergency', 'urgent')),
  triggered_by_utterance_id uuid references utterance(id) on delete set null,
  matched_text text,
  created_at timestamptz not null default now()
);

create table if not exists report (
  id uuid primary key default gen_random_uuid(),
  interview_session_id uuid not null references interview_session(id) on delete cascade,
  status text not null default 'ready' check (status in ('ready', 'reviewed')),
  quality jsonb not null,
  bank_version text not null,
  assembled_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by_doctor_id uuid references doctor(id) on delete set null
);
create unique index if not exists report_session_unique on report (interview_session_id);

create table if not exists report_item (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references report(id) on delete cascade,
  slot_key text not null,
  section text not null,
  label text not null,
  value text not null,
  status text not null,
  verified boolean not null default false,
  source_utterance_id uuid references utterance(id) on delete set null,
  position integer not null default 0
);
create index if not exists report_item_report_idx on report_item (report_id);

create table if not exists report_revision (
  id uuid primary key default gen_random_uuid(),
  report_item_id uuid not null references report_item(id) on delete cascade,
  doctor_id uuid not null references doctor(id) on delete restrict,
  previous_value text,
  new_value text not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists audit_event (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid references clinic(id) on delete set null,
  actor_type text not null check (actor_type in ('doctor', 'patient', 'system')),
  actor_id text,
  action text not null,
  subject_type text,
  subject_id text,
  metadata jsonb not null default '{}'::jsonb,
  prev_hash text,
  hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists audit_event_created_idx on audit_event (created_at);

create table if not exists retention_run (
  id uuid primary key default gen_random_uuid(),
  ran_at timestamptz not null default now(),
  audio_deleted integer not null default 0,
  transcripts_deleted integer not null default 0,
  reports_deleted integer not null default 0
);

create table if not exists rate_limit (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0
);
create unique index if not exists rate_limit_key_window_unique on rate_limit (key, window_start);
