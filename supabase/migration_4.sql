-- Migration 4: Important Links stored on the profile.
-- NULL means the user has never saved links, so the starter links are shown until the first save.

alter table public.profiles add column if not exists important_links jsonb;
