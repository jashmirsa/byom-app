-- Migration 12: admin enhancements.
-- Run once in the Supabase SQL editor after schema.sql and migrations 2-11. Idempotent.
--
-- Covers:
--   1. Extra profile fields edited from Admin > User Management (country, genres).
--   2. Admins may upload profile photos and covers into any user's folder in byom-media.
--   3. custom_pages table for admin-built sidebar pages (public read, admin write).
--   4. Favicon: stored inside the app_branding row of app_settings (faviconUrl). The
--      brand-assets bucket and its admin policies come from migration 9, so no change is needed.

-- 1. Profile fields -----------------------------------------------------------
alter table public.profiles add column if not exists country text not null default '';
alter table public.profiles add column if not exists genres jsonb not null default '[]'::jsonb;

-- 2. Admin uploads to user folders in byom-media ------------------------------
drop policy if exists byom_media_admin_insert on storage.objects;
create policy byom_media_admin_insert on storage.objects for insert
  with check (bucket_id = 'byom-media' and public.is_admin());

drop policy if exists byom_media_admin_update on storage.objects;
create policy byom_media_admin_update on storage.objects for update
  using (bucket_id = 'byom-media' and public.is_admin())
  with check (bucket_id = 'byom-media' and public.is_admin());

-- 3. Custom pages -----------------------------------------------------------
create table if not exists public.custom_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 60),
  section_id text not null default 'admin',
  role_scope text not null default 'user' check (role_scope in ('admin', 'user')),
  blocks jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.custom_pages enable row level security;

drop policy if exists custom_pages_public_read on public.custom_pages;
create policy custom_pages_public_read on public.custom_pages for select
  using (auth.uid() is not null);

drop policy if exists custom_pages_admin_write on public.custom_pages;
create policy custom_pages_admin_write on public.custom_pages for all
  using (public.is_admin()) with check (public.is_admin());
