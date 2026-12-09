-- Homepage Studio follow-up: secondary hero button and hero showcase card fields,
-- plus explicit grants and admin write policies for Save & Publish.
-- Run after 20261210000000_homepage_settings.sql in the Supabase SQL editor. Safe to re-run.

alter table public.homepage_settings
  add column if not exists secondary_cta_text text not null default 'Explore Official BYOM Card',
  add column if not exists secondary_cta_link text not null default '/card/byom',
  add column if not exists showcase_gig_title text not null default 'Saturday Night Live',
  add column if not exists showcase_gig_subtitle text not null default 'Cape Town · 14 Nov',
  add column if not exists showcase_gig_status text not null default 'CONFIRMED',
  add column if not exists showcase_revenue text not null default 'R 24,800',
  add column if not exists showcase_talent_title text not null default 'Your work, ready to share';

-- The singleton row the app reads and upserts (id = 1).
insert into public.homepage_settings (id) values (1)
on conflict (id) do nothing;

grant select on public.homepage_settings to anon, authenticated;
grant insert, update on public.homepage_settings to authenticated;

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
