-- Homepage Studio v2: YouTube background, theme colours, and editable page sections.
-- Run after 20261210000000_homepage_settings.sql and 20261210000100_homepage_settings_followup.sql.

alter table public.homepage_settings
  add column if not exists youtube_url text not null default '',
  add column if not exists bg_media_type text not null default 'upload',
  add column if not exists primary_text_color text not null default '#ffffff',
  add column if not exists secondary_text_color text not null default '#a1a1aa',
  add column if not exists accent_color text not null default '#ffffff',
  add column if not exists card_surface_color text not null default '#141417',
  add column if not exists card_border_opacity integer not null default 8,
  add column if not exists header_config jsonb not null default '{}'::jsonb,
  add column if not exists features_section jsonb not null default '{}'::jsonb,
  add column if not exists setup_section jsonb not null default '{}'::jsonb,
  add column if not exists footer_config jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'homepage_settings_bg_media_type_check'
      and conrelid = 'public.homepage_settings'::regclass
  ) then
    alter table public.homepage_settings
      add constraint homepage_settings_bg_media_type_check check (bg_media_type in ('upload', 'youtube'));
  end if;
end $$;

insert into public.homepage_settings (id) values (1)
on conflict (id) do nothing;

-- Repair the mojibake middle dot written by the follow-up migration.
update public.homepage_settings
set showcase_gig_subtitle = 'Cape Town · 14 Nov'
where showcase_gig_subtitle = 'Cape Town Â· 14 Nov';
