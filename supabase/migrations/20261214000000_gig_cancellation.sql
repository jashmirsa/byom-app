-- Cancel & restore for gigs. A cancelled gig keeps its row and is marked with status 'Cancelled'.
alter table public.gigs add column if not exists cancelled_at timestamptz;
alter table public.gigs add column if not exists cancellation_reason text not null default '';

-- The public card count should not include cancelled gigs.
create or replace function public.upcoming_gig_count(profile_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer from public.gigs
  where owner_id = profile_id
    and gig_date >= current_date
    and status <> 'Cancelled';
$$;
