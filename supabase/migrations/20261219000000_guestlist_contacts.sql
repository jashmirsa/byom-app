-- Guestlist Bin: a persistent, per-user directory of guests for quick-select and batch invites.
-- Every row is scoped to auth.uid(); no admin override, so one user's bin is never visible to another.

create table if not exists public.guestlist_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  phone_handle text,
  default_tier text not null default 'GUESTLIST',
  notes text,
  last_invited_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists guestlist_contacts_user_idx on public.guestlist_contacts (user_id, full_name);

alter table public.guestlist_contacts enable row level security;

drop policy if exists "guestlist_contacts owner access" on public.guestlist_contacts;
create policy "guestlist_contacts owner access" on public.guestlist_contacts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.guestlist_contacts to authenticated, service_role;

-- Backfill: one bin entry per unique guest (name + email) already on a guestlist.
-- The most recent row supplies the details; last_invited_at is the latest time that guest was added.
insert into public.guestlist_contacts (user_id, full_name, email, phone_handle, default_tier, last_invited_at)
select distinct on (g.user_id, lower(g.guest_name_key), lower(g.guest_email_key))
  g.user_id,
  g.guest_name_key,
  g.guest_email_key,
  trim(g.guest_phone),
  g.pass_tier,
  g.last_seen
from (
  select
    e.*,
    trim(e.guest_name) as guest_name_key,
    trim(e.guest_email) as guest_email_key,
    max(e.created_at) over (
      partition by e.user_id, lower(trim(e.guest_name)), lower(trim(e.guest_email))
    ) as last_seen
  from public.guestlist_entries e
  where trim(e.guest_name) <> ''
) g
order by g.user_id, lower(g.guest_name_key), lower(g.guest_email_key), g.created_at desc;
