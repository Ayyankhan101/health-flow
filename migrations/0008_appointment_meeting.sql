-- Phase 6 (meeting): Healthflow never hosts video — the doctor pastes the
-- clinic's external room link (Google Meet, Zoom, …) onto the appointment,
-- and the patient only ever sees it once the appointment is paid (the locked
-- flow: booking -> AI draft -> payment -> meeting). Nullable: a link the
-- clinic has not set yet is an honest state, not an error.
alter table appointment add column if not exists meeting_url text;
