-- Public release metadata and authenticated beta feedback.
-- Admin privileges follow public.is_admin(), used by the existing BYOM schema.

create table if not exists public.app_releases (
  id text primary key default 'byom' check (id = 'byom'),
  version_tag text not null default 'v1.0.0-beta',
  windows_url text not null default '',
  android_url text not null default '',
  windows_file_size text not null default '',
  android_file_size text not null default '',
  release_notes text[] not null default array['Initial BYOM desktop and tablet beta release.']::text[],
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.app_releases enable row level security;
grant select on public.app_releases to anon, authenticated;
grant insert, update on public.app_releases to authenticated;

drop policy if exists "Public can read app releases" on public.app_releases;
create policy "Public can read app releases" on public.app_releases
  for select to anon, authenticated using (true);

drop policy if exists "Admins can insert app releases" on public.app_releases;
create policy "Admins can insert app releases" on public.app_releases
  for insert to authenticated with check (public.is_admin());

drop policy if exists "Admins can update app releases" on public.app_releases;
create policy "Admins can update app releases" on public.app_releases
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.app_releases (id) values ('byom') on conflict (id) do nothing;

create table if not exists public.beta_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_email text not null,
  category text not null check (category in ('Bug', 'UI/UX', 'Feature Request')),
  platform text not null check (platform in ('Windows Desktop', 'Android App')),
  app_version text not null,
  message text not null check (char_length(trim(message)) between 1 and 5000),
  status text not null default 'New' check (status in ('New', 'In Progress', 'Resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists beta_feedback_status_created_idx on public.beta_feedback (status, created_at desc);
create index if not exists beta_feedback_user_created_idx on public.beta_feedback (user_id, created_at desc);

alter table public.beta_feedback enable row level security;
grant insert, select, update on public.beta_feedback to authenticated;

drop policy if exists "Users can submit beta feedback" on public.beta_feedback;
create policy "Users can submit beta feedback" on public.beta_feedback
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and lower(user_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "Admins can read beta feedback" on public.beta_feedback;
create policy "Admins can read beta feedback" on public.beta_feedback
  for select to authenticated using (public.is_admin());

drop policy if exists "Admins can update beta feedback" on public.beta_feedback;
create policy "Admins can update beta feedback" on public.beta_feedback
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
