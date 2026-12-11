-- BYO DJ guest EFT checkout: bank details, purchase requests, proof-of-payment storage, and email-based license claims.
-- Guests submit requests through the plugins-license Edge Function (service role), which validates the amount and plugin.
-- Admins review requests and approve them, which issues a serial key. Safe to re-run.

-- Single-row bank details shown on the public checkout modal.
create table if not exists public.plugin_payment_settings (
  id text primary key default 'default' check (id = 'default'),
  bank_name text not null default '',
  account_holder text not null default '',
  account_number text not null default '',
  branch_code text not null default '',
  account_type text not null default '',
  reference_prefix text not null default 'BYODJ',
  instructions text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.plugin_payment_settings enable row level security;

drop policy if exists "plugin payment settings public read" on public.plugin_payment_settings;
create policy "plugin payment settings public read"
  on public.plugin_payment_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "plugin payment settings admin write" on public.plugin_payment_settings;
create policy "plugin payment settings admin write"
  on public.plugin_payment_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.plugin_payment_settings to anon, authenticated;
grant insert, update on public.plugin_payment_settings to authenticated;
grant all on public.plugin_payment_settings to service_role;

-- Guest and member EFT requests. Rows are written by plugins-license so the amount always comes from the plugin's listed price.
create table if not exists public.plugin_purchase_requests (
  id uuid primary key default gen_random_uuid(),
  plugin_id uuid not null references public.plugins (id) on delete cascade,
  buyer_name text not null check (length(trim(buyer_name)) between 1 and 120),
  buyer_email text not null check (buyer_email like '%@%.%'),
  payment_reference text not null check (length(trim(payment_reference)) between 3 and 40),
  amount numeric(10, 2) not null check (amount >= 0),
  currency text not null check (currency in ('ZAR', 'USD')),
  proof_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  license_id uuid references public.plugin_licenses (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists plugin_purchase_requests_status_idx on public.plugin_purchase_requests (status, created_at desc);

alter table public.plugin_purchase_requests enable row level security;

drop policy if exists "plugin purchase requests admin read" on public.plugin_purchase_requests;
create policy "plugin purchase requests admin read"
  on public.plugin_purchase_requests for select
  to authenticated
  using (public.is_admin());

drop policy if exists "plugin purchase requests admin write" on public.plugin_purchase_requests;
create policy "plugin purchase requests admin write"
  on public.plugin_purchase_requests for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, update on public.plugin_purchase_requests to authenticated;
grant all on public.plugin_purchase_requests to service_role;

-- Licenses bought by email are matched to an account by email, so a guest who signs up later sees their keys.
create index if not exists plugin_licenses_buyer_email_idx on public.plugin_licenses (buyer_email);

-- Private bucket for proof-of-payment uploads. Guests can upload; only admins read, through signed URLs from the function.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'plugin-payment-proofs',
  'plugin-payment-proofs',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];

drop policy if exists "plugin payment proofs guest upload" on storage.objects;
create policy "plugin payment proofs guest upload"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'plugin-payment-proofs');
