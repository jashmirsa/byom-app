-- Per-logo "white / invert" flags so organizers can render dark-artwork PNGs crisp white on dark glass.
alter table public.ticketbro_events
  add column if not exists organizer_logo_invert boolean not null default false,
  add column if not exists venue_logo_invert boolean not null default false;
