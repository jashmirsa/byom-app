-- migration_9: global branding, theme accent, module feature switches and custom sidebar layout.
-- Run in the Supabase SQL editor after schema.sql and migrations 2-8. Safe to re-run.
--
-- app_settings keys used by the app:
--   app_branding       { logoUrl, accentColor }
--   app_features       { [featureKey]: boolean }   (missing key = enabled)
--   sidebar_nav_order  { sectionOrder, itemOrders, sectionMeta, pageMeta }   (layout v2)

-- 1. Brand assets bucket (public read, admin write) for the global app logo.
insert into storage.buckets (id, name, public)
values ('brand-assets', 'brand-assets', true)
on conflict (id) do update set public = true;

drop policy if exists "brand assets public read" on storage.objects;
create policy "brand assets public read"
  on storage.objects for select
  using (bucket_id = 'brand-assets');

drop policy if exists "brand assets admin insert" on storage.objects;
create policy "brand assets admin insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'brand-assets'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

drop policy if exists "brand assets admin update" on storage.objects;
create policy "brand assets admin update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

drop policy if exists "brand assets admin delete" on storage.objects;
create policy "brand assets admin delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'brand-assets'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

-- 2. Branding and feature switches must be readable before sign-in (login screen logo and accent).
drop policy if exists "app_settings branding readable by anyone" on public.app_settings;
create policy "app_settings branding readable by anyone"
  on public.app_settings for select
  to anon, authenticated
  using (key in ('app_branding', 'app_features'));

-- 3. Seed defaults without overwriting existing values.
insert into public.app_settings (key, value)
values ('app_branding', '{"logoUrl": "", "accentColor": "#67e8f9"}'::jsonb)
on conflict (key) do nothing;

insert into public.app_settings (key, value)
values ('app_features', '{}'::jsonb)
on conflict (key) do nothing;

-- 4. Realtime for notifications (live bell badge) and app_settings (already added in app_settings.sql).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_settings'
  ) then
    alter publication supabase_realtime add table public.app_settings;
  end if;
end $$;
