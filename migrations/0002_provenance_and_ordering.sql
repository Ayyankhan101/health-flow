-- A slot may be explicitly not provided (no source utterance), and retention may
-- delete a transcript later; a report item whose source is gone is shown as
-- unverified rather than silently dropped.
alter table slot_value alter column source_utterance_id drop not null;
alter table slot_value alter column value drop not null;

alter table slot_value drop constraint if exists slot_value_source_utterance_id_fkey;
alter table slot_value
  add constraint slot_value_source_utterance_id_fkey
  foreign key (source_utterance_id) references utterance(id) on delete set null;

-- Deterministic ordering for the audit hash chain.
alter table audit_event add column if not exists seq bigserial;
create unique index if not exists audit_event_seq_unique on audit_event (seq);
