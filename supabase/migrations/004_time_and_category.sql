-- 004: total cooking time and main category (V8, VR-22, VR-23, decisions 0008 and 0011).
-- Run once in the Supabase SQL editor, before the app version 0.8.0 is published.
--
-- Both columns are optional: existing recipes get no time and no category.
-- The existing grants and the recipes_all policy (001) cover new columns, so
-- no access rules change. The category ids are the ids of
-- src/core/categories.json (a test checks that the lists match); the shown
-- names are only in the app.

alter table public.recipes
  add column total_minutes int check (total_minutes between 1 and 10080), -- 1 min – 7 days
  add column category text check (category in ('aamupala', 'keitot', 'paaruoat',
    'salaatit', 'lisukkeet', 'leivonta', 'jalkiruoat', 'juomat'));
