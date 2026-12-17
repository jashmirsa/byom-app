-- Organizer and venue branding, social links, age restriction and sponsors for public event pages.
-- Anonymous reads already go through the ticketbro_events table grant and public read policy, so no RPC change is needed.
alter table public.ticketbro_events
  add column if not exists organizer_logo_url text,
  add column if not exists venue_logo_url text,
  add column if not exists social_links jsonb not null default '[]'::jsonb,
  add column if not exists age_restriction text not null default '',
  add column if not exists sponsors jsonb not null default '[]'::jsonb;
