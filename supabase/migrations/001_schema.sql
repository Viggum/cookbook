-- 001 Tables, membership check and access rules (B3, TS-02).
-- Run once in the Supabase SQL editor (docs/DEVELOPMENT.md).
--
-- Every right depends on one check: is the signed-in user in public.members.
-- Rows are added to members only in the SQL editor (003_members.sql); the app
-- has no write access to it.

create table public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 200),
  servings int not null default 4 check (servings between 1 and 99),
  ingredients jsonb not null default '[]',
  instructions text not null default '',
  tags text[] not null default '{}',
  source text,
  image_path text,
  thumb_path text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_by uuid not null default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now()
);

-- security definer: reads members regardless of the caller's own rights.
create function public.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members where user_id = auth.uid()) $$;

-- On every update: new modification time and modifier (VR-05, VR-15), and the
-- creation fields stay as they were.
create function public.touch_recipe() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.updated_at := now();
  -- In the SQL editor auth.uid() is null: keep the previous modifier then.
  new.updated_by := coalesce(auth.uid(), old.updated_by);
  return new;
end $$;

create trigger recipes_touch before update on public.recipes
for each row execute function public.touch_recipe();

alter table public.members enable row level security;
alter table public.recipes enable row level security;

create policy members_read on public.members
  for select to authenticated using ((select public.is_member()));

create policy recipes_all on public.recipes
  for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));

-- Data API: new Supabase projects no longer expose public tables automatically,
-- so grant the signed-in role exactly what the app uses. Signed-out requests
-- (anon) get nothing, even before RLS (TS-02).
revoke all on public.members, public.recipes from anon, authenticated;
grant select on public.members to authenticated;
grant select, insert, update, delete on public.recipes to authenticated;

-- is_member() is needed only inside the rules above, not as a public endpoint.
revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;
