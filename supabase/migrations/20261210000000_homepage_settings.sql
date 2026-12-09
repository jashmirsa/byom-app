-- Homepage Studio: settings for the public byom.co.za pre-login landing page.
-- Single row (id = 1). Public read so visitors see it before signing in; admins write it.
-- Run in the Supabase SQL editor. Safe to re-run.

create table if not exists public.homepage_settings (
  id smallint primary key default 1 check (id = 1),
  hero_title text not null default E'Be Your Own\nManager.',
  hero_subtitle text not null default 'One home for artists, DJs and creators to manage gigs, invoices, revenue, media kits and a live Talent Card that''s ready to share.',
  hero_cta_text text not null default 'Get Started Free',
  hero_cta_link text not null default '',
  hero_video_url text not null default '',
  hero_video_opacity smallint not null default 60 check (hero_video_opacity between 0 and 100),
  gradient_start_color text not null default '#09090b' check (gradient_start_color ~* '^#[0-9a-f]{6}$'),
  gradient_end_color text not null default '#09090b' check (gradient_end_color ~* '^#[0-9a-f]{6}$'),
  gradient_angle text not null default '180deg',
  gradient_opacity smallint not null default 0 check (gradient_opacity between 0 and 100),
  promo_banner_enabled boolean not null default false,
  promo_badge text not null default 'NEW',
  promo_text text not null default '',
  promo_cta_text text not null default 'Learn more',
  promo_cta_url text not null default '',
  promo_accent_color text not null default '#ffffff' check (promo_accent_color ~* '^#[0-9a-f]{6}$'),
  updated_at timestamptz not null default now()
);

alter table public.homepage_settings enable row level security;

drop policy if exists "homepage settings public read" on public.homepage_settings;
create policy "homepage settings public read"
  on public.homepage_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "homepage settings admin insert" on public.homepage_settings;
create policy "homepage settings admin insert"
  on public.homepage_settings for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

drop policy if exists "homepage settings admin update" on public.homepage_settings;
create policy "homepage settings admin update"
  on public.homepage_settings for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

insert into public.homepage_settings (id) values (1)
on conflict (id) do nothing;

-- Background video bucket: public read, admin write, 50 MB limit, mp4 / webm only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'homepage-media',
  'homepage-media',
  true,
  52428800,
  array['video/mp4', 'video/webm']
)
on conflict (id) do update
set public = true,
    file_size_limit = 52428800,
    allowed_mime_types = array['video/mp4', 'video/webm'];

drop policy if exists "homepage media public read" on storage.objects;
create policy "homepage media public read"
  on storage.objects for select
  using (bucket_id = 'homepage-media');

drop policy if exists "homepage media admin insert" on storage.objects;
create policy "homepage media admin insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'homepage-media'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

drop policy if exists "homepage media admin update" on storage.objects;
create policy "homepage media admin update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'homepage-media'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

drop policy if exists "homepage media admin delete" on storage.objects;
create policy "homepage media admin delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'homepage-media'
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

-- Live updates on byom.co.za when an admin saves.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'homepage_settings'
    )
  then
    alter publication supabase_realtime add table public.homepage_settings;
  end if;
end $$;
