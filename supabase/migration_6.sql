-- Migration 6: DJ Prep Plugin System - BYOM DJ: Prepare for Gig

-- User plugins table: tracks which paid plugins users have access to
create table if not exists public.user_plugins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dj_prep_unlocked boolean not null default false,
  unlocked_at timestamp with time zone,
  unlocked_by uuid references auth.users(id),
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  unique(user_id)
);

-- DJ Crates: Collections of tracks organized by user
create table if not exists public.dj_crates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color_accent text not null default '#06B6D4',
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

-- DJ Crate Tracks: Individual tracks within a crate with metadata
create table if not exists public.dj_crate_tracks (
  id uuid primary key default gen_random_uuid(),
  crate_id uuid not null references public.dj_crates(id) on delete cascade,
  title text not null,
  artist text not null,
  bpm numeric,
  musical_key text,
  rating integer default 0 check (rating >= 0 and rating <= 5),
  is_ready boolean not null default false,
  hot_cues jsonb,
  edit_markers jsonb,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

-- RLS Policies for user_plugins
alter table public.user_plugins enable row level security;

-- Users can read their own plugin status
create policy "Users can view own plugin status"
  on public.user_plugins
  for select
  using (auth.uid() = user_id);

-- Admins can read all plugin statuses (role is stored lowercase: 'admin', see schema.sql and lib/auth.js ROLES.ADMIN)
create policy "Admins can view all plugin statuses"
  on public.user_plugins
  for select
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

-- Admins can update any user's plugin status
create policy "Admins can update plugin status"
  on public.user_plugins
  for update
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

-- Users may create only their own locked row; admins may insert any row (needed for upsert on first unlock)
create policy "System can insert plugin records"
  on public.user_plugins
  for insert
  with check (
    (auth.uid() = user_id and dj_prep_unlocked = false)
    or exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

-- RLS Policies for dj_crates
alter table public.dj_crates enable row level security;

-- Users can read their own crates
create policy "Users can view own crates"
  on public.dj_crates
  for select
  using (auth.uid() = user_id);

-- Users can create crates
create policy "Users can create crates"
  on public.dj_crates
  for insert
  with check (auth.uid() = user_id);

-- Users can update their own crates
create policy "Users can update own crates"
  on public.dj_crates
  for update
  using (auth.uid() = user_id);

-- Users can delete their own crates
create policy "Users can delete own crates"
  on public.dj_crates
  for delete
  using (auth.uid() = user_id);

-- RLS Policies for dj_crate_tracks
alter table public.dj_crate_tracks enable row level security;

-- Users can read tracks in their own crates
create policy "Users can view tracks in own crates"
  on public.dj_crate_tracks
  for select
  using (
    exists (
      select 1 from public.dj_crates
      where dj_crates.id = crate_id and dj_crates.user_id = auth.uid()
    )
  );

-- Users can create tracks in their crates
create policy "Users can create tracks in own crates"
  on public.dj_crate_tracks
  for insert
  with check (
    exists (
      select 1 from public.dj_crates
      where dj_crates.id = crate_id and dj_crates.user_id = auth.uid()
    )
  );

-- Users can update tracks in their crates
create policy "Users can update tracks in own crates"
  on public.dj_crate_tracks
  for update
  using (
    exists (
      select 1 from public.dj_crates
      where dj_crates.id = crate_id and dj_crates.user_id = auth.uid()
    )
  );

-- Users can delete tracks from their crates
create policy "Users can delete tracks from own crates"
  on public.dj_crate_tracks
  for delete
  using (
    exists (
      select 1 from public.dj_crates
      where dj_crates.id = crate_id and dj_crates.user_id = auth.uid()
    )
  );

-- Indexes for performance
create index if not exists idx_user_plugins_user_id on public.user_plugins(user_id);
create index if not exists idx_dj_crates_user_id on public.dj_crates(user_id);
create index if not exists idx_dj_crate_tracks_crate_id on public.dj_crate_tracks(crate_id);
