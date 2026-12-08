-- Shared app-wide settings (key/value). Currently stores the global sidebar menu order.
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.app_settings enable row level security;

drop policy if exists "app_settings readable by signed-in users" on public.app_settings;
create policy "app_settings readable by signed-in users"
  on public.app_settings for select
  to authenticated
  using (true);

drop policy if exists "app_settings insert by admins" on public.app_settings;
create policy "app_settings insert by admins"
  on public.app_settings for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

drop policy if exists "app_settings update by admins" on public.app_settings;
create policy "app_settings update by admins"
  on public.app_settings for update
  to authenticated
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

-- Realtime postgres_changes only fires for tables in the supabase_realtime publication.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_settings'
  ) then
    alter publication supabase_realtime add table public.app_settings;
  end if;
end $$;
