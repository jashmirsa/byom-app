-- Press Folders / Event Galleries: allow artists to organize event photos (e.g., "Sean Paul Concert Set")

create table if not exists public.press_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default '',
  slug text not null,
  description text not null default '',
  cover_image_url text,
  show_on_card boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, slug)
);

create index if not exists press_folders_owner_idx on public.press_folders (owner_id, created_at desc);

-- Add optional folder_id to press kit data structure via updated_at trigger
-- Note: press media is stored as JSONB within press_kits.data, so we update the structure
-- by modifying how we store photos to include an optional folder_id field within each photo object.

-- RLS for press_folders: owners and admins have full access.
alter table public.press_folders enable row level security;

drop policy if exists press_folders_owner_all on public.press_folders;
create policy press_folders_owner_all on public.press_folders for all
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- Public read: folders for approved profiles with show_on_card = true
drop policy if exists press_folders_public_read on public.press_folders;
create policy press_folders_public_read on public.press_folders for select
  using (
    show_on_card = true
    and exists (select 1 from public.profiles p where p.id = owner_id and p.status = 'approved')
  );

-- Grant explicit permissions to prevent "permission denied for table" errors on fresh deployments
grant select on table public.press_folders to anon;
grant select, insert, update, delete on table public.press_folders to authenticated;
grant select, insert, update, delete on table public.press_folders to service_role;
