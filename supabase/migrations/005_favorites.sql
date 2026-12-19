-- 005: each member's own favourite recipes (V9, VR-24, decisions 0008 and 0012).
-- Run once in the Supabase SQL editor, before the app version 0.9.0 is published.
--
-- The only table whose rows belong to one user rather than to all members:
-- a member sees, adds and removes only rows with their own user_id, so the
-- other member's favourites never reach the phone (tools/access-check.sh
-- checks this). The app sends only recipe_id; user_id comes from the session.
-- Deleting a recipe deletes its favourites (on delete cascade); referential
-- actions are not limited by RLS, so the other member's row goes too.

create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

alter table public.favorites enable row level security;

create policy favorites_own on public.favorites
  for all to authenticated
  using ((select public.is_member()) and user_id = (select auth.uid()))
  with check ((select public.is_member()) and user_id = (select auth.uid()));

-- Data API: as in 001, the signed-in role gets exactly what the app uses.
-- A favourite is added or removed, never changed, so there is no update right.
revoke all on public.favorites from anon, authenticated;
grant select, insert, delete on public.favorites to authenticated;
