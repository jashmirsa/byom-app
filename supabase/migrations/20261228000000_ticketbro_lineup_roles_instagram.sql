-- Split 'Event Host / MC' into 'Event Host' and 'MC', keeping the legacy value valid for existing rows.
alter table public.ticketbro_lineup_cards drop constraint if exists ticketbro_lineup_cards_role_check;
alter table public.ticketbro_lineup_cards add constraint ticketbro_lineup_cards_role_check
  check (role in ('Headliner', 'Event Host', 'MC', 'Event Host / MC', 'Supporting DJ', 'Guest Act'));

-- Dedicated Instagram link for lineup cards.
alter table public.ticketbro_lineup_cards add column if not exists instagram_url text not null default '';
