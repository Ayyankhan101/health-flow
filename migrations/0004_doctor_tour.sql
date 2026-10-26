-- The first-run dashboard tour is remembered per doctor, not per browser, so
-- it does not reappear when the same doctor signs in on a new device. Null
-- means "not seen yet"; the first stamp wins and is never moved.
alter table doctor add column if not exists tour_completed_at timestamptz;
