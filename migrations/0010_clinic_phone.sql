-- The clinic's own number, shown to a patient as a tap-to-call button when
-- they are stuck or have finished. It is a public front-desk line, not patient
-- data, so it is stored as plain text. Null means the clinic has not set one
-- and the patient simply sees no call button.
alter table clinic add column if not exists phone text;
