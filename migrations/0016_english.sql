-- The English of what a patient wrote in Urdu, Roman Urdu or Pashto, for the doctor
-- (ADR-0017). One encrypted map from each text to its English, beside the report and
-- not in it, so no version of a report changes. Older intakes simply have none.
alter table symptom_submission add column english_cipher text;
