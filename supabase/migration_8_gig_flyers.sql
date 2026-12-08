-- Migration 8: gig flyer thumbnails.
-- Run once in the Supabase SQL editor. Idempotent.
-- The app writes flyer_url on every gig save, so this must run before deploying the new build.

alter table public.gigs add column if not exists flyer_url text;

insert into storage.buckets (id, name, public)
values ('gig-flyers', 'gig-flyers', true)
on conflict (id) do update set public = true;

drop policy if exists gig_flyers_public_read on storage.objects;
create policy gig_flyers_public_read on storage.objects
  for select using (bucket_id = 'gig-flyers');

drop policy if exists gig_flyers_owner_insert on storage.objects;
create policy gig_flyers_owner_insert on storage.objects
  for insert with check (
    bucket_id = 'gig-flyers'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists gig_flyers_owner_update on storage.objects;
create policy gig_flyers_owner_update on storage.objects
  for update using (
    bucket_id = 'gig-flyers'
    and (storage.foldername(name))[1] = auth.uid()::text
  ) with check (
    bucket_id = 'gig-flyers'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
