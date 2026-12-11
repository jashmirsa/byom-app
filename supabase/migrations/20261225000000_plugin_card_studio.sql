-- Plugin card studio: card styling, Coming Soon release state, and per-surface visibility.
-- Coming Soon rows are standalone cards that have no bundle yet, so bundle_url and sha256_hash become nullable.
-- Available rows must still carry a bundle and hash. The storefront view is the only public read path.
-- Safe to re-run.

alter table public.plugins
  add column if not exists banner_image_url text,
  add column if not exists logo_scale integer not null default 100,
  add column if not exists banner_gradient_opacity integer not null default 80,
  add column if not exists release_status text not null default 'available',
  add column if not exists sort_order integer not null default 0,
  add column if not exists show_in_hub boolean not null default true;

alter table public.plugins alter column bundle_url drop not null;
alter table public.plugins alter column sha256_hash drop not null;

alter table public.plugins drop constraint if exists plugins_logo_scale_check;
alter table public.plugins add constraint plugins_logo_scale_check
  check (logo_scale between 50 and 200);

alter table public.plugins drop constraint if exists plugins_banner_gradient_opacity_check;
alter table public.plugins add constraint plugins_banner_gradient_opacity_check
  check (banner_gradient_opacity between 0 and 100);

alter table public.plugins drop constraint if exists plugins_release_status_check;
alter table public.plugins add constraint plugins_release_status_check
  check (release_status in ('available', 'coming_soon'));

alter table public.plugins drop constraint if exists plugins_available_bundle_check;
alter table public.plugins add constraint plugins_available_bundle_check
  check (release_status = 'coming_soon' or (bundle_url is not null and sha256_hash is not null));

-- Storefront view. Anonymous visitors see published rows only. Signed-in users also see rows shown in the Plugin Hub.
-- New columns are appended so create or replace view can keep the existing column list.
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
  p.manifest_json ->> 'platform' as platform,
  p.banner_image_url,
  p.logo_scale,
  p.banner_gradient_opacity,
  p.release_status,
  p.sort_order,
  p.show_in_hub,
  p.is_published_public
from public.plugins p
where p.is_published_public
  or (p.show_in_hub and auth.role() = 'authenticated');

grant select on public.plugin_store_listings to anon, authenticated;
