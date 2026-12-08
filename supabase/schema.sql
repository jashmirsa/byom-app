-- B.Y.O.M schema. Run once in the Supabase SQL editor (idempotent where possible).

-- Profiles: one row per auth user.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  display_name text not null default '',
  account_type text not null default 'dj' check (account_type in ('dj', 'influencer')),
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  is_verified boolean not null default false,
  tagline text not null default '',
  bio text not null default '',
  city text not null default '',
  booking_email text not null default '',
  phone text not null default '',
  currency text not null default 'ZAR',
  avatar_url text,
  cover_url text,
  logo_url text,
  social_links jsonb not null default '{}'::jsonb,
  card_settings jsonb not null default '{}'::jsonb,
  card_visibility jsonb not null default '{}'::jsonb,
  theme_settings jsonb not null default '{}'::jsonb,
  important_links jsonb,
  invoice_settings jsonb,
  banking_details jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Blocks self-promotion: only admins may change role, status or verification.
create or replace function public.guard_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() and (
    new.role is distinct from old.role
    or new.status is distinct from old.status
    or new.is_verified is distinct from old.is_verified
  ) then
    raise exception 'Only admins can change role, status or verification';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_privileges();

-- Creates the profile on sign-up. The Jashmir account is granted the admin role and verification.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_owner boolean := lower(new.email) = 'jashmir@pianoland.co.za';
begin
  insert into public.profiles (
    id, username, display_name, account_type, city, booking_email,
    role, status, is_verified
  )
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'username', ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    coalesce(new.raw_user_meta_data ->> 'account_type', 'dj'),
    coalesce(new.raw_user_meta_data ->> 'city', ''),
    coalesce(new.raw_user_meta_data ->> 'booking_email', new.email),
    case when is_owner then 'admin' else 'user' end,
    case when is_owner then 'approved' else 'pending' end,
    is_owner
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Gigs, venues and promoters.
create table if not exists public.gigs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default '',
  venue text not null default '',
  city text not null default '',
  gig_date date,
  start_time text not null default '',
  end_time text not null default '',
  fee numeric,
  currency text not null default 'ZAR',
  status text not null default 'booked',
  details jsonb not null default '{}'::jsonb,
  linked_venue_ids uuid[] not null default '{}',
  linked_promoter_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('venue', 'promoter')),
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  city text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Invoices.
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  invoice_number text not null default '',
  subject text not null default '',
  client_name text not null default '',
  client_company text not null default '',
  client_email text not null default '',
  client_address text not null default '',
  issue_date date,
  due_date date,
  currency text not null default 'ZAR',
  status text not null default 'draft',
  template text not null default 'classic',
  line_items jsonb not null default '[]'::jsonb,
  subtotal numeric not null default 0,
  total numeric not null default 0,
  banking_details jsonb not null default '{}'::jsonb,
  notes text not null default '',
  override_logo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Press kits (one per profile, Gig Guide settings included in data) and rate cards.
create table if not exists public.press_kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.rate_cards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  finish text not null default 'matte',
  card_label text not null default '',
  currency text not null default 'ZAR',
  valid_until date,
  terms text not null default '',
  services jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Networking: scouted venues, brand CRM deals and pitch drafts.
create table if not exists public.networking_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('scouted_venue', 'brand_crm', 'pitch_draft')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Notifications. user_id is the recipient.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('bookings', 'system', 'networking', 'invoices')),
  title text not null default '',
  body text not null default '',
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- Platform settings: singleton row id = 1.
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, data) values (1, '{}'::jsonb)
on conflict (id) do nothing;

-- Admin broadcast log.
create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles (id) on delete set null,
  title text not null default '',
  body text not null default '',
  target text not null default 'all',
  recipient_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- Row-level security.
alter table public.profiles enable row level security;
alter table public.gigs enable row level security;
alter table public.contacts enable row level security;
alter table public.invoices enable row level security;
alter table public.press_kits enable row level security;
alter table public.rate_cards enable row level security;
alter table public.networking_items enable row level security;
alter table public.notifications enable row level security;
alter table public.platform_settings enable row level security;
alter table public.broadcasts enable row level security;

-- Profiles: approved profiles are public (for /card/:username); owners edit their own row.
drop policy if exists profiles_public_read on public.profiles;
create policy profiles_public_read on public.profiles for select
  using (status = 'approved' or id = auth.uid() or public.is_admin());

drop policy if exists profiles_owner_update on public.profiles;
create policy profiles_owner_update on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete on public.profiles for delete
  using (public.is_admin());

-- Owner-scoped tables: owners and admins have full access.
do $$
declare
  t text;
begin
  foreach t in array array['gigs', 'contacts', 'invoices', 'press_kits', 'rate_cards', 'networking_items']
  loop
    execute format('drop policy if exists %I_owner_all on public.%I', t, t);
    execute format(
      'create policy %I_owner_all on public.%I for all using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin())',
      t, t
    );
  end loop;
end;
$$;

-- Public card reads: press kits and rate cards for approved profiles.
drop policy if exists press_kits_public_read on public.press_kits;
create policy press_kits_public_read on public.press_kits for select
  using (exists (select 1 from public.profiles p where p.id = owner_id and p.status = 'approved'));

drop policy if exists rate_cards_public_read on public.rate_cards;
create policy rate_cards_public_read on public.rate_cards for select
  using (exists (select 1 from public.profiles p where p.id = owner_id and p.status = 'approved'));

-- Upcoming gig count for the public card, without exposing gig details.
create or replace function public.upcoming_gig_count(profile_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer from public.gigs
  where owner_id = profile_id and gig_date >= current_date;
$$;

-- Notifications: recipients manage their own; anyone may file a booking enquiry for an approved profile.
drop policy if exists notifications_owner_all on public.notifications;
create policy notifications_owner_all on public.notifications for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists notifications_booking_enquiry on public.notifications;
create policy notifications_booking_enquiry on public.notifications for insert
  with check (
    category = 'bookings'
    and exists (select 1 from public.profiles p where p.id = user_id and p.status = 'approved')
  );

-- Platform settings: anyone reads (login copy, admin card), only admins write.
drop policy if exists platform_settings_read on public.platform_settings;
create policy platform_settings_read on public.platform_settings for select using (true);

drop policy if exists platform_settings_admin_write on public.platform_settings;
create policy platform_settings_admin_write on public.platform_settings for update
  using (public.is_admin()) with check (public.is_admin());

-- Broadcasts: admins only.
drop policy if exists broadcasts_admin_all on public.broadcasts;
create policy broadcasts_admin_all on public.broadcasts for all
  using (public.is_admin()) with check (public.is_admin());

-- Public media bucket. Uploads are limited to each user's own folder (path starts with their user id).
insert into storage.buckets (id, name, public)
values ('byom-media', 'byom-media', true)
on conflict (id) do update set public = true;

drop policy if exists byom_media_public_read on storage.objects;
create policy byom_media_public_read on storage.objects for select
  using (bucket_id = 'byom-media');

drop policy if exists byom_media_owner_write on storage.objects;
create policy byom_media_owner_write on storage.objects for insert
  with check (bucket_id = 'byom-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists byom_media_owner_update on storage.objects;
create policy byom_media_owner_update on storage.objects for update
  using (bucket_id = 'byom-media' and (storage.foldername(name))[1] = auth.uid()::text);
