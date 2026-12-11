-- Plugin registry: admin-managed desktop plugins (.byom-plugin bundles).
-- Admins upload and toggle plugins through the plugins-admin Edge Function (service role).
-- Authenticated users can read enabled plugins; admins can read and write every row.
-- Bundles live in a private bucket. bundle_url stores the storage object path (not a public URL);
-- clients create signed URLs with supabase.storage.from('plugin-bundles').createSignedUrl(path).
-- Safe to re-run.

create table if not exists public.plugins (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  name text not null,
  version text not null,
  bundle_url text not null,
  sha256_hash text not null check (sha256_hash ~ '^[0-9a-f]{64}$'),
  manifest_json jsonb not null default '{}'::jsonb,
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists plugins_enabled_idx on public.plugins (is_enabled);

create or replace function public.plugins_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists plugins_touch_updated_at on public.plugins;
create trigger plugins_touch_updated_at
  before update on public.plugins
  for each row execute function public.plugins_touch_updated_at();

alter table public.plugins enable row level security;

drop policy if exists "plugins read enabled or admin" on public.plugins;
create policy "plugins read enabled or admin"
  on public.plugins for select
  to authenticated
  using (is_enabled or public.is_admin());

drop policy if exists "plugins admin write" on public.plugins;
create policy "plugins admin write"
  on public.plugins for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.plugins to authenticated;
grant all on public.plugins to service_role;

-- Private bundle bucket: 50 MB limit, zip-based archives only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'plugin-bundles',
  'plugin-bundles',
  false,
  52428800,
  array['application/zip', 'application/x-zip-compressed', 'application/octet-stream']
)
on conflict (id) do update
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = array['application/zip', 'application/x-zip-compressed', 'application/octet-stream'];

-- Bundles can be read by admins, or by authenticated users while the owning plugin is enabled.
drop policy if exists "plugin bundles read" on storage.objects;
create policy "plugin bundles read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'plugin-bundles'
    and (
      public.is_admin()
      or exists (
        select 1 from public.plugins
        where plugins.bundle_url = storage.objects.name
          and plugins.is_enabled
      )
    )
  );

drop policy if exists "plugin bundles admin write" on storage.objects;
create policy "plugin bundles admin write"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'plugin-bundles' and public.is_admin())
  with check (bucket_id = 'plugin-bundles' and public.is_admin());
