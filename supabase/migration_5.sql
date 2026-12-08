-- Migration 5: invoice business details and banking stored on the profile.
-- NULL means nothing has been saved yet; the app then falls back to legacy card_settings values.

alter table public.profiles add column if not exists invoice_settings jsonb;
alter table public.profiles add column if not exists banking_details jsonb;
