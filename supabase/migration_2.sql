-- B.Y.O.M. migration 2. Run once in the Supabase SQL Editor after schema.sql.

-- 1. Email on profiles (admin lists need it). Backfilled from auth.users.
alter table public.profiles add column if not exists email text;
update public.profiles p
  set email = lower(u.email)
  from auth.users u
  where u.id = p.id and p.email is null;

-- 2. jsonb homes for fields the schema has no columns for.
alter table public.invoices add column if not exists record jsonb not null default '{}'::jsonb;
alter table public.broadcasts add column if not exists data jsonb not null default '{}'::jsonb;

-- 3. Networking lists that were missing from the category check.
alter table public.networking_items drop constraint if exists networking_items_category_check;
alter table public.networking_items add constraint networking_items_category_check
  check (category in ('scouted_venue', 'brand_crm', 'pitch_draft', 'social_campaign', 'content_post', 'content_vault'));

-- 4. Sign-up trigger: writes email, and approves automatically when the admin turned approval off.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_owner boolean := lower(new.email) = 'jashmir@pianoland.co.za';
  require_approval boolean;
begin
  select coalesce((data -> 'settings' -> 'toggles' ->> 'requireApproval')::boolean, true)
    into require_approval
    from public.platform_settings
    where id = 1;

  insert into public.profiles (
    id, email, username, display_name, account_type, city, booking_email,
    role, status, is_verified
  )
  values (
    new.id,
    lower(new.email),
    nullif(new.raw_user_meta_data ->> 'username', ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    coalesce(new.raw_user_meta_data ->> 'account_type', 'dj'),
    coalesce(new.raw_user_meta_data ->> 'city', ''),
    coalesce(new.raw_user_meta_data ->> 'booking_email', new.email),
    case when is_owner then 'admin' else 'user' end,
    case when is_owner or not coalesce(require_approval, true) then 'approved' else 'pending' end,
    is_owner
  );
  return new;
end;
$$;

-- 5. Admin-only hard delete of a user (removes the auth user and profile).
create or replace function public.admin_delete_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can delete users.';
  end if;
  if target = auth.uid() then
    raise exception 'You cannot delete your own account.';
  end if;
  delete from public.profiles where id = target;
  delete from auth.users where id = target;
end;
$$;

revoke all on function public.admin_delete_user(uuid) from public;
grant execute on function public.admin_delete_user(uuid) to authenticated;
