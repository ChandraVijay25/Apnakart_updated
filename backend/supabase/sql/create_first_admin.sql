-- Run only after the person has registered and verified their email in ApnaKart.
-- Replace the email below with the exact email address of the intended administrator.
-- Execute this manually as the Supabase project owner in the SQL Editor.

begin;
update public.profiles
set role = 'admin', account_status = 'active'
where lower(email) = lower('replace-with-admin-email@example.com');

-- This should return exactly one row. If it returns zero, check that the user
-- completed registration/email verification and that the email is correct.
select id, full_name, email, role, account_status
from public.profiles
where lower(email) = lower('replace-with-admin-email@example.com');
commit;
