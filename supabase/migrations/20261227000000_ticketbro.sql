-- TicketBro module: events, ticket tiers, orders, issued QR tickets, check-ins, lineup cards,
-- affiliate links, promo codes, checkout questions, browser scanners and organizer payout profiles.
-- Organizer-owned rows are scoped by user_id (admins keep the usual override). Published events and
-- their tiers and lineup are readable by anonymous visitors so the public event page works.

create table if not exists public.ticketbro_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default '',
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  website_url text not null default '',
  poster_url text not null default '',
  gallery_urls text[] not null default '{}',
  description_html text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  is_private boolean not null default false,
  is_published boolean not null default false,
  event_mode text not null default 'single' check (event_mode in ('single', 'multi_day')),
  venue_name text not null default '',
  venue_address text not null default '',
  venue_lat double precision,
  venue_lng double precision,
  show_location boolean not null default true,
  currency text not null default 'ZAR' check (currency = 'ZAR'),
  fee_mode text not null default 'buyer' check (fee_mode in ('buyer', 'absorb')),
  donations_enabled boolean not null default false,
  donation_presets_cents integer[] not null default '{}',
  meta_pixel_id text not null default '',
  split_payments_enabled boolean not null default false,
  seating_enabled boolean not null default false,
  waitlist_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ticketbro_events_user_idx on public.ticketbro_events (user_id);

create table if not exists public.ticketbro_tiers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  price_cents integer not null default 0 check (price_cents >= 0),
  quantity_cap integer check (quantity_cap is null or quantity_cap >= 0),
  sales_start timestamptz,
  sales_end timestamptz,
  color text not null default '#8B5CF6',
  is_hidden boolean not null default false,
  is_closed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists ticketbro_tiers_event_idx on public.ticketbro_tiers (event_id, sort_order);

create table if not exists public.ticketbro_lineup_cards (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  source_profile_id uuid references public.profiles(id) on delete set null,
  stage_name text not null default '',
  photo_url text not null default '',
  role text not null default 'Supporting DJ' check (role in ('Headliner', 'Event Host / MC', 'Supporting DJ', 'Guest Act')),
  genre text not null default '',
  set_start text not null default '',
  set_end text not null default '',
  stage text not null default 'Main Stage',
  confirmation text not null default 'Pending' check (confirmation in ('Confirmed', 'Pending', 'Soundcheck time')),
  social_links jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists ticketbro_lineup_event_idx on public.ticketbro_lineup_cards (event_id, sort_order);

create table if not exists public.ticketbro_affiliates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  promoter_name text not null default '',
  promoter_email text not null default '',
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  commission_type text not null default 'percent' check (commission_type in ('percent', 'fixed')),
  -- percent: basis points (1000 = 10%). fixed: cents per ticket.
  commission_value integer not null default 0 check (commission_value >= 0),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (event_id, slug)
);

create table if not exists public.ticketbro_promo_codes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9_-]{3,32}$'),
  discount_type text not null default 'percent' check (discount_type in ('percent', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  max_redemptions integer check (max_redemptions is null or max_redemptions >= 0),
  redemptions integer not null default 0 check (redemptions >= 0),
  valid_from timestamptz,
  valid_until timestamptz,
  tier_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (event_id, code)
);

create table if not exists public.ticketbro_checkout_questions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  field_type text not null default 'text' check (field_type in ('text', 'dropdown', 'checkbox')),
  options text[] not null default '{}',
  is_required boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.ticketbro_orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  buyer_name text not null default '',
  buyer_email text not null default '',
  buyer_phone text not null default '',
  subtotal_cents integer not null default 0 check (subtotal_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  fee_cents integer not null default 0 check (fee_cents >= 0),
  donation_cents integer not null default 0 check (donation_cents >= 0),
  total_cents integer not null default 0 check (total_cents >= 0),
  currency text not null default 'ZAR',
  status text not null default 'pending' check (status in ('pending', 'paid', 'refunded', 'failed')),
  payment_provider text not null default 'sandbox',
  payment_reference text unique,
  promoter_id uuid references public.ticketbro_affiliates(id) on delete set null,
  promo_code_id uuid references public.ticketbro_promo_codes(id) on delete set null,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists ticketbro_orders_event_idx on public.ticketbro_orders (event_id, created_at desc);

create table if not exists public.ticketbro_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.ticketbro_orders(id) on delete cascade,
  tier_id uuid references public.ticketbro_tiers(id) on delete set null,
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null check (unit_price_cents >= 0)
);

create table if not exists public.ticketbro_issuances (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('anonymous', 'email')),
  tier_id uuid references public.ticketbro_tiers(id) on delete set null,
  recipient_name text not null default '',
  recipient_email text not null default '',
  pass_count integer not null check (pass_count > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.ticketbro_scanner_sessions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null unique,
  label text not null default '',
  mode text not null default 'single' check (mode in ('single', 'multi_day')),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ticketbro_issued_tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tier_id uuid references public.ticketbro_tiers(id) on delete set null,
  order_id uuid references public.ticketbro_orders(id) on delete set null,
  issuance_id uuid references public.ticketbro_issuances(id) on delete set null,
  -- Cryptographically random, generated by the app (24 random bytes, base64url). Encoded in the QR code.
  qr_token text not null unique check (length(qr_token) >= 32),
  holder_name text not null default '',
  holder_email text not null default '',
  status text not null default 'valid' check (status in ('valid', 'void', 'refunded')),
  checked_in_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists ticketbro_tickets_event_idx on public.ticketbro_issued_tickets (event_id);

create table if not exists public.ticketbro_checkins (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.ticketbro_events(id) on delete cascade,
  ticket_id uuid not null references public.ticketbro_issued_tickets(id) on delete cascade,
  scanner_session_id uuid references public.ticketbro_scanner_sessions(id) on delete set null,
  session_date date not null,
  result text not null check (result in ('admitted', 'duplicate', 'invalid')),
  scanned_at timestamptz not null default now()
);

-- One admission per ticket per session day. Duplicate attempts are logged with result = 'duplicate'.
create unique index if not exists ticketbro_checkins_admit_once
  on public.ticketbro_checkins (ticket_id, session_date) where result = 'admitted';

create table if not exists public.ticketbro_payout_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  entity_type text not null default 'sole_proprietor' check (entity_type in ('sole_proprietor', 'company')),
  account_holder_name text not null default '',
  registration_number text not null default '',
  bank_name text not null default '',
  account_number text not null default '',
  branch_code text not null default '',
  verification_status text not null default 'Pending' check (verification_status in ('Pending', 'Approved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Row level security. Every organizer table uses the same owner rule as the guestlist module.
alter table public.ticketbro_events enable row level security;
alter table public.ticketbro_tiers enable row level security;
alter table public.ticketbro_lineup_cards enable row level security;
alter table public.ticketbro_affiliates enable row level security;
alter table public.ticketbro_promo_codes enable row level security;
alter table public.ticketbro_checkout_questions enable row level security;
alter table public.ticketbro_orders enable row level security;
alter table public.ticketbro_order_items enable row level security;
alter table public.ticketbro_issuances enable row level security;
alter table public.ticketbro_scanner_sessions enable row level security;
alter table public.ticketbro_issued_tickets enable row level security;
alter table public.ticketbro_checkins enable row level security;
alter table public.ticketbro_payout_profiles enable row level security;

do $$
declare
  owned_table text;
begin
  foreach owned_table in array array[
    'ticketbro_events', 'ticketbro_tiers', 'ticketbro_lineup_cards', 'ticketbro_affiliates',
    'ticketbro_promo_codes', 'ticketbro_checkout_questions', 'ticketbro_orders', 'ticketbro_issuances',
    'ticketbro_scanner_sessions', 'ticketbro_issued_tickets', 'ticketbro_payout_profiles'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', owned_table || ' owner access', owned_table);
    execute format(
      'create policy %I on public.%I for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin())',
      owned_table || ' owner access', owned_table
    );
  end loop;
end $$;

-- Child rows carry no user_id, so ownership is checked through their parent order.
drop policy if exists "ticketbro_order_items owner access" on public.ticketbro_order_items;
create policy "ticketbro_order_items owner access" on public.ticketbro_order_items
  for all
  using (exists (select 1 from public.ticketbro_orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.ticketbro_orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));

drop policy if exists "ticketbro_checkins owner access" on public.ticketbro_checkins;
create policy "ticketbro_checkins owner access" on public.ticketbro_checkins
  for all
  using (exists (select 1 from public.ticketbro_events e where e.id = event_id and (e.user_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.ticketbro_events e where e.id = event_id and (e.user_id = auth.uid() or public.is_admin())));

-- Public reads for the public event page. Only published events are visible to anonymous visitors.
drop policy if exists "ticketbro_events public read" on public.ticketbro_events;
create policy "ticketbro_events public read" on public.ticketbro_events
  for select to anon using (is_published);

drop policy if exists "ticketbro_tiers public read" on public.ticketbro_tiers;
create policy "ticketbro_tiers public read" on public.ticketbro_tiers
  for select to anon using (exists (select 1 from public.ticketbro_events e where e.id = event_id and e.is_published));

drop policy if exists "ticketbro_lineup_cards public read" on public.ticketbro_lineup_cards;
create policy "ticketbro_lineup_cards public read" on public.ticketbro_lineup_cards
  for select to anon using (exists (select 1 from public.ticketbro_events e where e.id = event_id and e.is_published));

grant select on public.ticketbro_events, public.ticketbro_tiers, public.ticketbro_lineup_cards to anon;

grant select, insert, update, delete on
  public.ticketbro_events, public.ticketbro_tiers, public.ticketbro_lineup_cards, public.ticketbro_affiliates,
  public.ticketbro_promo_codes, public.ticketbro_checkout_questions, public.ticketbro_orders,
  public.ticketbro_order_items, public.ticketbro_issuances, public.ticketbro_scanner_sessions,
  public.ticketbro_issued_tickets, public.ticketbro_checkins, public.ticketbro_payout_profiles
  to authenticated, service_role;
