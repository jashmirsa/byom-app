-- Admins upload plugin bundles straight from the browser (supabase.storage upload with upsert: true).
-- Upsert needs insert and update rights on storage.objects, so the bucket gets explicit per-command policies.
-- Safe to re-run.

drop policy if exists "plugin bundles admin write" on storage.objects;

drop policy if exists "plugin bundles admin insert" on storage.objects;
create policy "plugin bundles admin insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'plugin-bundles' and public.is_admin());

drop policy if exists "plugin bundles admin update" on storage.objects;
create policy "plugin bundles admin update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'plugin-bundles' and public.is_admin())
  with check (bucket_id = 'plugin-bundles' and public.is_admin());

drop policy if exists "plugin bundles admin delete" on storage.objects;
create policy "plugin bundles admin delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'plugin-bundles' and public.is_admin());
