-- The interview cursor must survive across requests: which questions were asked
-- and how many unanswered attempts each has had.
alter table interview_session add column if not exists asked_question_ids jsonb not null default '[]'::jsonb;
alter table interview_session add column if not exists attempts jsonb not null default '{}'::jsonb;
