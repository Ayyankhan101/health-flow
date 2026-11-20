-- Doctor directory (Phase 2): patients browsing the dashboard see each doctor's
-- name and speciality before booking. Nullable — a doctor may not have one yet,
-- and the directory then shows the name alone.
alter table doctor
  add column if not exists speciality text;
