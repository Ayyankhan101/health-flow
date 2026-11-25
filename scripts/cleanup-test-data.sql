-- Removes the data left behind by automated tests and probes. Run through
-- scripts/cleanup-test-data.sh, which wraps it in a transaction.
--
-- Deletes cascade: removing a patient removes its appointments, interview
-- sessions, consent records, answers, reports and payments. audit_event has no
-- foreign key and is append-only, so the audit trail is intentionally kept.
--
-- Kept on purpose: the seeded demo patients (Bilal, Ahmed, Sana), every doctor,
-- the seeded account patient@bashir.clinic, and any account that does not match
-- the test e-mail patterns below.

\echo ---- patients that STAY (anything not matching the test patterns)
select p.first_name, p.account_id is not null as has_account
  from patient p
 where p.first_name !~ '^(E2E |Journey|Probe |Turn Probe|Voice Probe|AI Probe|Mic Probe)'
 order by 1;

\echo ---- accounts that STAY
select email from patient_account
 where email !~ '^(e2e-patient-|journey-).*@example\.test$'
 order by 1;

\echo ---- deleting
with d as (
  delete from patient
   where first_name ~ '^(E2E |Journey|Probe |Turn Probe|Voice Probe|AI Probe|Mic Probe)'
  returning id
) select count(*) as patients_deleted from d;

with d as (
  delete from patient_account
   where email ~ '^(e2e-patient-|journey-).*@example\.test$'
  returning id
) select count(*) as accounts_deleted from d;

-- Bookings made by the booking tests against the seeded patient: created after the
-- original seed (2026-11-13), no interview started, nothing paid.
with d as (
  delete from appointment a
   where a.created_at > '2026-11-20'
     and not exists (select 1 from interview_session s where s.appointment_id = a.id)
     and not exists (select 1 from payment y where y.appointment_id = a.id)
  returning id
) select count(*) as leftover_bookings_deleted from d;

\echo ---- left afterwards
select (select count(*) from patient) as patients,
       (select count(*) from patient_account) as accounts,
       (select count(*) from appointment) as appointments,
       (select count(*) from interview_session) as sessions,
       (select count(*) from report) as reports,
       (select count(*) from payment) as payments;
