-- SQL PATCH FOR DJ PREP PLUGIN UNLOCK FIX
-- Run this in your Supabase SQL Editor to fix the RLS policies

-- ============================================================================
-- FIX 1: Drop and recreate the incorrect RLS policies
-- ============================================================================

-- Drop the old policies (they compared role = 'Admin', which never matches the stored lowercase 'admin')
drop policy if exists "Admins can view all plugin statuses" on public.user_plugins;
drop policy if exists "Admins can update plugin status" on public.user_plugins;
drop policy if exists "System can insert plugin records" on public.user_plugins;

-- Role values are lowercase ('admin', see schema.sql and lib/auth.js ROLES.ADMIN), so compare case-insensitively
create policy "Admins can view all plugin statuses"
  on public.user_plugins
  for select
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and lower(profiles.role) = 'admin'
    )
  );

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

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check if the user_plugins table has any records
select count(*) as total_records from public.user_plugins;

-- Check a specific user's plugin status (replace UUID with real user ID)
-- select * from public.user_plugins where user_id = 'YOUR-USER-ID-HERE';

-- Verify RLS policies are in place
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  qual,
  with_check
from pg_policies
where tablename = 'user_plugins'
order by policyname;

-- ============================================================================
-- NOTES
-- ============================================================================
-- 1. This patch compares profiles.role case-insensitively to 'admin' (the stored value, matching ROLES.ADMIN in lib/auth.js)
-- 2. Admins can read and update any user's plugin status; the insert policy lets admins insert any row and users insert only their own locked row
-- 3. After applying this patch, admins will be able to read and update all user plugin statuses
-- 4. Users will still only be able to read their own plugin status
-- 5. The DjPluginContext.jsx now uses .maybeSingle() instead of .single() to safely handle missing records
