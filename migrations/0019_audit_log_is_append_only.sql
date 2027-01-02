-- Entries of the audit log are only ever added (ADR-0028). The app has no code that
-- changes or deletes one; this makes the database refuse it as well. Once per statement,
-- so that emptying the table is refused too, and "always", so that the setting which
-- switches off ordinary triggers during a copy does not switch off this one.
--
-- The role that owns the table can still remove the trigger. It stops mistakes and
-- faults in the app. The nightly check of the chain notices when it is gone. Neither
-- stops somebody who controls the server.
--
-- A release migrates while the one before it still serves people, and everything they do
-- writes to this table. Rather than make them wait for a long time, give up.
set local lock_timeout = '5s';

create function refuse_audit_change() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  raise exception 'Entries of the audit log cannot be changed or deleted (%)', tg_op
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_event_append_only
  before update or delete or truncate on audit_event
  for each statement execute function refuse_audit_change();
alter table audit_event enable always trigger audit_event_append_only;
