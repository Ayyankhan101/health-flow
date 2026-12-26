-- Payment can be switched off (ADR-0012). A visit owes a fee only when it was booked
-- while payment was on; every other visit, earlier ones included, stays open to its
-- doctor whatever the setting becomes later.
alter table appointment add column payment_due boolean not null default false;
