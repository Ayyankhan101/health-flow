-- Personal details are encrypted by the application before they are stored (ADR-0013).
-- An encrypted value is different every time, so sign-in and "already registered"
-- compare a keyed hash of the contact instead. This only adds and loosens: rows stay
-- as they are until `npm run db:seal` encrypts them, and both forms can be read.
alter table user_account add column email_index text;
alter table user_account add column mobile_index text;
create unique index user_account_email_index_unique on user_account (email_index);
create unique index user_account_mobile_index_unique on user_account (mobile_index);

-- A date and a checked list cannot hold an encrypted value.
alter table patient_profile
  alter column date_of_birth type text using to_char(date_of_birth, 'YYYY-MM-DD');
alter table patient_profile drop constraint patient_profile_gender_check;
