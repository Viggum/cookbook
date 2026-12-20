-- 006: remove a tag from every recipe at once (V10, VR-17, decision 0013).
-- Run once in the Supabase SQL editor, before the app version 0.10.0 is published.
--
-- One statement in one transaction: the tag goes from all the recipes that
-- have it, or from none (no half-done state). The function runs with the
-- caller's rights (security invoker), so the recipes_all rule (RLS, 001)
-- limits it to members like any other update. It also refuses a non-member
-- outright with 42501, which tools/access-check.sh checks without changing
-- anything. The update trigger (001) sets updated_at and updated_by, so a
-- member editing one of the recipes at the same time gets the conflict
-- question (VR-15) instead of silently bringing the tag back.
-- Returns the changed rows, so the app updates its list without a new load.

create function public.remove_tag(tag_name text) returns setof public.recipes
language plpgsql volatile security invoker set search_path = ''
as $$
begin
  if not (select public.is_member()) then
    raise exception 'not a member' using errcode = '42501';
  end if;
  return query
    with changed as (
      update public.recipes
      set tags = array_remove(tags, tag_name)
      where tag_name = any(tags)
      returning *
    )
    select * from changed;
end $$;

-- Data API: only signed-in users may call it (and only members get past the
-- check above). Supabase grants new functions to anon by default: take it away.
revoke execute on function public.remove_tag(text) from public, anon;
grant execute on function public.remove_tag(text) to authenticated;
