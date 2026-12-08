-- Migration 7: Verified Brand & Promoter Directory
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- Access model:
--   * Signed-in B.Y.O.M users: SELECT only, and only active rows.
--   * B.Y.O.M admins (public.is_admin()): full INSERT, UPDATE, DELETE and logo upload.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table if not exists public.verified_brands (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  logo_url text,
  logo_background text not null default 'dark' check (logo_background in ('dark', 'light')),
  category text not null check (category in (
    'Festival Promoter',
    'Streaming & Entertainment',
    'Alcohol & Beverage',
    'Fashion & Streetwear',
    'Tech & Gaming',
    'Hospitality & Nightlife'
  )),
  opportunity_type text not null default 'brand_deal' check (opportunity_type in ('dj_booking', 'brand_deal')),
  region_city text not null default '',
  contact_name text,
  contact_role text,
  contact_email text,
  contact_phone text,
  instagram_handle text,
  website_url text,
  pitch_note text,
  is_verified boolean not null default true,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists verified_brands_category_idx on public.verified_brands (category);
create index if not exists verified_brands_active_idx on public.verified_brands (is_active);
create index if not exists verified_brands_featured_idx on public.verified_brands (is_featured);

create or replace function public.verified_brands_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists verified_brands_touch_updated_at on public.verified_brands;
create trigger verified_brands_touch_updated_at
  before update on public.verified_brands
  for each row execute function public.verified_brands_touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.verified_brands enable row level security;

drop policy if exists verified_brands_select on public.verified_brands;
create policy verified_brands_select on public.verified_brands for select
  to authenticated
  using (is_active or public.is_admin());

drop policy if exists verified_brands_admin_insert on public.verified_brands;
create policy verified_brands_admin_insert on public.verified_brands for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists verified_brands_admin_update on public.verified_brands;
create policy verified_brands_admin_update on public.verified_brands for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists verified_brands_admin_delete on public.verified_brands;
create policy verified_brands_admin_delete on public.verified_brands for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Logo storage bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('brand-logos', 'brand-logos', true)
on conflict (id) do update set public = true;

drop policy if exists brand_logos_read on storage.objects;
create policy brand_logos_read on storage.objects for select
  to authenticated
  using (bucket_id = 'brand-logos');

drop policy if exists brand_logos_admin_insert on storage.objects;
create policy brand_logos_admin_insert on storage.objects for insert
  to authenticated
  with check (bucket_id = 'brand-logos' and public.is_admin());

drop policy if exists brand_logos_admin_update on storage.objects;
create policy brand_logos_admin_update on storage.objects for update
  to authenticated
  using (bucket_id = 'brand-logos' and public.is_admin())
  with check (bucket_id = 'brand-logos' and public.is_admin());

drop policy if exists brand_logos_admin_delete on storage.objects;
create policy brand_logos_admin_delete on storage.objects for delete
  to authenticated
  using (bucket_id = 'brand-logos' and public.is_admin());

-- ---------------------------------------------------------------------------
-- SAMPLE seed rows
-- These are placeholders only. Edit or delete them in the admin modal before
-- real outreach. Contact details use the example.com domain on purpose.
-- ---------------------------------------------------------------------------
insert into public.verified_brands (
  id, name, category, opportunity_type, region_city,
  contact_name, contact_role, contact_email, instagram_handle, website_url,
  pitch_note, is_verified, is_featured, is_active
) values
  (
    'sample-ultra-south-africa',
    'Ultra South Africa',
    'Festival Promoter',
    'dj_booking',
    'Cape Town and Johannesburg, South Africa',
    'Sample Talent Contact',
    'Talent Buyer',
    'talent@sample.example.com',
    'ultrasouthafrica',
    'https://example.com',
    'SAMPLE ENTRY: Lead with a recent festival or club set and the audience it drew. Keep the ask to one slot.',
    true, true, true
  ),
  (
    'sample-red-bull',
    'Red Bull',
    'Alcohol & Beverage',
    'brand_deal',
    'Global',
    'Sample Partnerships Contact',
    'Partnerships Manager',
    'partnerships@sample.example.com',
    'redbull',
    'https://example.com',
    'SAMPLE ENTRY: Pitch a specific campaign idea with clear deliverables and a content format they already use.',
    true, true, true
  ),
  (
    'sample-netflix',
    'Netflix',
    'Streaming & Entertainment',
    'brand_deal',
    'Global',
    'Sample Music Partnerships Contact',
    'Music Partnerships Lead',
    'music@sample.example.com',
    'netflix',
    'https://example.com',
    'SAMPLE ENTRY: Focus on soundtrack or playlist fit for a specific title or series.',
    true, false, true
  )
on conflict (id) do nothing;
