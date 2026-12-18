-- 003 The two members (B3, TS-04). THIS FILE IS ONLY A TEMPLATE.
--
-- Copy it into the Supabase SQL editor, replace the four <…> values there and
-- run it after creating both users (Authentication → Users). Never commit the
-- real values: e-mail addresses and names must not enter the repository.
-- A filled-in local copy, if you want one: supabase/003_members.local.sql
-- (ignored by git).

insert into public.members (user_id, display_name)
select id, '<nimi 1>' from auth.users where email = '<sähköposti 1>'
union all
select id, '<nimi 2>' from auth.users where email = '<sähköposti 2>';

-- Check: must return 2 rows. Fewer means an e-mail address did not match a user.
select display_name from public.members;
