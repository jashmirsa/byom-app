-- Idempotent TicketBro event columns: logo invert/scale, cover photo.
-- Safe to re-run. Public pages read these through the existing anon table grant on ticketbro_events.

alter table public.ticketbro_events
  add column if not exists organizer_logo_invert boolean not null default false,
  add column if not exists venue_logo_invert boolean not null default false,
  add column if not exists organizer_logo_scale numeric(3,2) not null default 1.00,
  add column if not exists venue_logo_scale numeric(3,2) not null default 1.00,
  add column if not exists cover_photo_url text;

alter table public.ticketbro_events drop constraint if exists ticketbro_events_organizer_logo_scale_check;
alter table public.ticketbro_events add constraint ticketbro_events_organizer_logo_scale_check
  check (organizer_logo_scale between 0.50 and 2.00);

alter table public.ticketbro_events drop constraint if exists ticketbro_events_venue_logo_scale_check;
alter table public.ticketbro_events add constraint ticketbro_events_venue_logo_scale_check
  check (venue_logo_scale between 0.50 and 2.00);

notify pgrst, 'reload schema';
