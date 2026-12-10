-- Per-user pass overrides. A null column means "use the admin default" from app_settings.key = 'guestlist_pass_defaults'.
-- The admin default is a row in app_settings, so no seed is needed here.
alter table public.guestlist_templates
  add column if not exists pass_theme text check (pass_theme in ('gold', 'silver', 'holographic')),
  add column if not exists pass_header_label text,
  add column if not exists pass_footer_note text;
