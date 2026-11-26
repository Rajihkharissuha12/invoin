-- Migration 04: Storage buckets and policies
-- Two private buckets:
--   company-assets  — logo, QRIS, signature (500 KB cap; app enforces 200 KB for signature)
--   payment-proofs  — transfer proofs (2 MB cap)
-- Path convention: {user_id}/...   Only owner (and admin for payment-proofs SELECT) touches it.

begin;

-- ============================================================================
-- Create buckets
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('company-assets', 'company-assets', false, 512000,
        array['image/png','image/jpeg','image/webp']::text[])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 2097152,
        array['image/png','image/jpeg','image/webp']::text[])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================================
-- company-assets policies — owner only, path starts with their uid
-- ============================================================================
create policy "company_assets_select_own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "company_assets_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "company_assets_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "company_assets_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ============================================================================
-- payment-proofs policies — owner INSERT/SELECT; admin SELECT all
-- ============================================================================
create policy "payment_proofs_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "payment_proofs_select_own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "payment_proofs_select_admin"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and public.is_admin()
  );

-- No UPDATE/DELETE grant to normal users on payment-proofs; admin/service role
-- can still operate via service role key from the server.

commit;
