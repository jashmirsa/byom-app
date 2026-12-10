-- Per-user public card button toggles, managed by the owner or an admin.
-- show_press_kit_pdf stays off by default; show_rate_card stays on by default.
alter table public.profiles
  add column if not exists show_press_kit_pdf boolean not null default false,
  add column if not exists show_rate_card boolean not null default true;
