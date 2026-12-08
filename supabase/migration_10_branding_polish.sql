-- migration_10: logo scale, site name and site tagline stored in the app_branding row.
-- Run in the Supabase SQL editor after migration_9. Safe to re-run.
--
-- app_branding keys (in addition to logoUrl and accentColor):
--   logoScale    integer 50-150, default 100
--   siteName     default 'B.Y.O.M'
--   siteTagline  default 'Artist & Creator Hub'

-- Existing values win. Only missing keys are filled with defaults.
update public.app_settings
set value = jsonb_build_object('logoScale', 100, 'siteName', 'B.Y.O.M', 'siteTagline', 'Artist & Creator Hub') || value
where key = 'app_branding';

insert into public.app_settings (key, value)
values ('app_branding', '{"logoUrl": "", "accentColor": "#67e8f9", "logoScale": 100, "siteName": "B.Y.O.M", "siteTagline": "Artist & Creator Hub"}'::jsonb)
on conflict (key) do nothing;
