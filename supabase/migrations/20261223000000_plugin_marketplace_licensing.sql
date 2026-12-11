-- BYO DJ marketplace: storefront listing fields, serial-key licenses, and paid-bundle access.
-- Admins manage listings and keys; users see only published listings (no bundle path) and their own licenses.
-- Writes to plugin_licenses go through the plugins-license Edge Function (service role).
-- Safe to re-run.

-- Storefront fields on the plugin registry.
alter table public.plugins
  add column if not exists tagline text not null default '',
  add column if not exists description text not null default '',
  add column if not exists features jsonb not null default '[]'::jsonb,
  add column if not exists logo_url text not null default '',
  add column if not exists insignia_url text not null default '',
  add column if not exists preview_image_url text not null default '',
  add column if not exists pricing_type text not null default 'free',
  add column if not exists price_zar numeric(10, 2),
  add column if not exists price_usd numeric(10, 2),
  add column if not exists is_published_public boolean not null default false;

alter table public.plugins drop constraint if exists plugins_pricing_type_check;
alter table public.plugins add constraint plugins_pricing_type_check
  check (pricing_type in ('free', 'paid'));

alter table public.plugins drop constraint if exists plugins_features_array_check;
alter table public.plugins add constraint plugins_features_array_check
  check (jsonb_typeof(features) = 'array');

alter table public.plugins drop constraint if exists plugins_prices_check;
alter table public.plugins add constraint plugins_prices_check
  check (
    (price_zar is null or price_zar >= 0)
    and (price_usd is null or price_usd >= 0)
    and (pricing_type = 'free' or price_zar is not null or price_usd is not null)
  );

-- Licenses: one row per serial key. A paid order starts as 'pending' with no key until an admin confirms payment.
create table if not exists public.plugin_licenses (
  id uuid primary key default gen_random_uuid(),
  plugin_id uuid not null references public.plugins (id) on delete restrict,
  serial_key text unique check (serial_key is null or serial_key ~ '^[A-Z0-9]{2,8}(-[A-Z0-9]{4}){4}$'),
  status text not null default 'available' check (status in ('available', 'pending', 'active', 'revoked')),
  owner_user_id uuid references auth.users (id) on delete set null,
  buyer_email text not null default '',
  machine_fingerprint text not null default '',
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  constraint plugin_licenses_key_required check (status = 'pending' or serial_key is not null),
  constraint plugin_licenses_owner_required check (status <> 'active' or owner_user_id is not null)
);

create index if not exists plugin_licenses_plugin_idx on public.plugin_licenses (plugin_id);
create index if not exists plugin_licenses_owner_idx on public.plugin_licenses (owner_user_id);

-- A user holds at most one open (pending or active) license per plugin.
create unique index if not exists plugin_licenses_one_open_per_owner_idx
  on public.plugin_licenses (plugin_id, owner_user_id)
  where owner_user_id is not null and status in ('pending', 'active');

alter table public.plugin_licenses enable row level security;

drop policy if exists "plugin licenses owner read" on public.plugin_licenses;
create policy "plugin licenses owner read"
  on public.plugin_licenses for select
  to authenticated
  using (owner_user_id = auth.uid() or public.is_admin());

drop policy if exists "plugin licenses admin write" on public.plugin_licenses;
create policy "plugin licenses admin write"
  on public.plugin_licenses for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.plugin_licenses to authenticated;
grant all on public.plugin_licenses to service_role;

-- Public storefront listing. The view runs as its owner so anonymous visitors can read published listings
-- without any access to plugins rows. It whitelists columns: bundle_url, sha256_hash and manifest_json are never exposed.
create or replace view public.plugin_store_listings as
select
  p.id,
  p.slug,
  p.name,
  p.version,
  p.tagline,
  p.description,
  p.features,
  p.logo_url,
  p.insignia_url,
  p.preview_image_url,
  p.pricing_type,
  p.price_zar,
  p.price_usd,
  p.manifest_json ->> 'platform' as platform
from public.plugins p
where p.is_published_public;

grant select on public.plugin_store_listings to anon, authenticated;

-- Public media for storefront logos, insignia and previews.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'plugin-media',
  'plugin-media',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set public = true,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

drop policy if exists "plugin media public read" on storage.objects;
create policy "plugin media public read"
  on storage.objects for select
  to public
  using (bucket_id = 'plugin-media');

drop policy if exists "plugin media admin write" on storage.objects;
create policy "plugin media admin write"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'plugin-media' and public.is_admin())
  with check (bucket_id = 'plugin-media' and public.is_admin());

-- Bundles: admins always; other users only while the plugin is enabled and either free or licensed to them.
drop policy if exists "plugin bundles read" on storage.objects;
create policy "plugin bundles read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'plugin-bundles'
    and (
      public.is_admin()
      or exists (
        select 1 from public.plugins p
        where p.bundle_url = storage.objects.name
          and p.is_enabled
          and (
            p.pricing_type = 'free'
            or exists (
              select 1 from public.plugin_licenses l
              where l.plugin_id = p.id
                and l.owner_user_id = auth.uid()
                and l.status = 'active'
            )
          )
      )
    )
  );

-- Add the public Plugins link to a saved header menu. Sites without a saved menu get it from the code defaults.
update public.homepage_settings
set header_config = jsonb_set(
  header_config,
  '{navLinks}',
  coalesce(header_config -> 'navLinks', '[]'::jsonb) || '[{"label": "Plugins", "href": "/plugins"}]'::jsonb
)
where id = 1
  and jsonb_typeof(header_config -> 'navLinks') = 'array'
  and not exists (
    select 1 from jsonb_array_elements(header_config -> 'navLinks') as link
    where link ->> 'href' = '/plugins'
  );
