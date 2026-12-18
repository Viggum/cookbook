-- 002 Private image bucket and its access rules (B3, TS-03).
-- Run after 001_schema.sql in the Supabase SQL editor.
--
-- Image files are never replaced: a changed image gets a new name, so no
-- update rule is needed (B3). Max 1 MiB per file, JPEG only (EV-04).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', false, 1048576, array['image/jpeg']);

create policy images_read on storage.objects for select to authenticated
  using (bucket_id = 'recipe-images' and (select public.is_member()));

create policy images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-images' and (select public.is_member()));

create policy images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-images' and (select public.is_member()));
