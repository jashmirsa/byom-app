-- Guestlist module: per-gig guest entries with pass codes, plus one broadcast email template per user.
-- Every row is scoped to the authenticated user through user_id; admins keep the usual override.

create table if not exists public.guestlist_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  gig_id uuid not null references public.gigs(id) on delete cascade,
  guest_name text not null default '',
  guest_email text not null default '',
  guest_phone text not null default '',
  plus_ones integer not null default 0 check (plus_ones between 0 and 20),
  pass_tier text not null default 'Guestlist',
  pass_code text not null unique,
  venue_logo_url text not null default '',
  status text not null default 'Pending' check (status in ('Pending', 'Sent', 'Checked In')),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists guestlist_entries_user_gig_idx on public.guestlist_entries (user_id, gig_id);

create table if not exists public.guestlist_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  subject_line text not null default '',
  heading_text text not null default '',
  body_message text not null default '',
  footer_note text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.guestlist_entries enable row level security;
alter table public.guestlist_templates enable row level security;

drop policy if exists "guestlist_entries owner access" on public.guestlist_entries;
create policy "guestlist_entries owner access" on public.guestlist_entries
  for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "guestlist_templates owner access" on public.guestlist_templates;
create policy "guestlist_templates owner access" on public.guestlist_templates
  for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

grant select, insert, update, delete on public.guestlist_entries to authenticated, service_role;
grant select, insert, update, delete on public.guestlist_templates to authenticated, service_role;
