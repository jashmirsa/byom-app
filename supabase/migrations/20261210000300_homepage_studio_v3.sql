-- Homepage Studio v3: header logo upload, centred footer, bottom CTA section.
-- Run after 20261210000200_homepage_studio_v2.sql.
-- hide_top_glass_bar is stored in the app_branding JSON in app_settings, so it needs no column here.

alter table public.homepage_settings
  add column if not exists homepage_logo_url text not null default '',
  add column if not exists header_logo_height integer not null default 36,
  add column if not exists show_header_wordmark boolean not null default false,
  add column if not exists footer_center_logo boolean not null default false,
  add column if not exists bottom_cta_section jsonb not null default '{}'::jsonb;

insert into public.homepage_settings (id) values (1)
on conflict (id) do nothing;
