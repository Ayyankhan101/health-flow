-- The doctor's go-ahead for the meeting. Until this is set the patient sees a
-- disabled "Join meeting" with a waiting note; the link itself never leaves the
-- server. Null means not opened. Saving a different link clears it again, so the
-- patient is never sent to a stale room without the doctor re-confirming.
alter table appointment add column if not exists meeting_opened_at timestamptz;
