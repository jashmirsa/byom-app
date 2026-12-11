-- My Rider module: saved Hospitality and Technical riders, optionally linked to a gig.
-- Rows are scoped to the authenticated user through user_id; admins keep the usual override.
-- gig_snapshot stores the gig details at save time so a rider still renders if the gig is later edited or deleted.

create table if not exists public.riders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  gig_id uuid references public.gigs(id) on delete set null,
  title text not null default 'Untitled rider',
  include_hospitality boolean not null default true,
  include_technical boolean not null default false,
  hospitality_items jsonb not null default '[]'::jsonb check (jsonb_typeof(hospitality_items) = 'array'),
  technical_items jsonb not null default '[]'::jsonb check (jsonb_typeof(technical_items) = 'array'),
  style_config jsonb not null default '{}'::jsonb check (jsonb_typeof(style_config) = 'object'),
  gig_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(gig_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists riders_user_updated_idx on public.riders (user_id, updated_at desc);
create index if not exists riders_gig_idx on public.riders (gig_id);

alter table public.riders enable row level security;

drop policy if exists "riders owner access" on public.riders;
create policy "riders owner access" on public.riders
  for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

grant select, insert, update, delete on public.riders to authenticated, service_role;
