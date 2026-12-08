-- migration_11: custom animated site intro (splash) uploaded in App Studio.
-- Run in the Supabase SQL editor after migration_10. Safe to re-run.
--
-- app_settings is key/value, so the intro fields live inside the app_branding JSON row
-- (readable before sign-in, like the logo). Keys:
--   splashMediaUrl        text, '' = none           (was splash_media_url)
--   splashMediaType       'video' | 'image' | 'default' (was splash_media_type)
--   splashEnabled         boolean, default true      (was splash_enabled)
--   splashFit             'contain' | 'cover', default 'contain' (was splash_fit)
--   splashMaxDurationSec  integer 1-60, default 8    (was splash_max_duration_sec)
--   splashSkipEnabled     boolean, default true      (Skip Intro pill)

-- 1. Splash media bucket: public read, admin write, 25 MB limit, mp4 / webm / gif / animated webp.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'splash-media',
  'splash-media',
  true,
  26214400,
  array['video/mp4', 'video/webm', 'image/gif', 'image/webp']
)
on conflict (id) do update
set public = true,
    file_size_limit = 26214400,
    allowed_mime_types = array['video/mp4', 'video/webm', 'image/gif', 'image/webp'];

drop policy if exists "splash media public read" on storage.objects;
create policy "splash media public read"
  on storage.objects for select
  using (bucket_id = 'splash-media');

drop policy if exists "splash media admin insert" on storage.objects;
create policy "splash media admin insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'splash-media'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

drop policy if exists "splash media admin update" on storage.objects;
create policy "splash media admin update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'splash-media'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

drop policy if exists "splash media admin delete" on storage.objects;
create policy "splash media admin delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'splash-media'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

-- 2. Intro defaults. Existing values win; only missing keys are filled.
update public.app_settings
set value = jsonb_build_object(
  'splashMediaUrl', '',
  'splashMediaType', 'default',
  'splashEnabled', true,
  'splashFit', 'contain',
  'splashMaxDurationSec', 8,
  'splashSkipEnabled', true
) || value
where key = 'app_branding';
