-- Migration 09: payment status redesign
-- ============================================================================
-- Context: iflue DOES NOT track client payments. Money lands in the user's
-- bank/QRIS outside the app. The user manually flips a sent invoice to paid
-- after they personally confirm the funds arrived.
--
-- Changes in this migration:
--   1. public.invoices: drop paid_amount; add paid_at, status_changed_at.
--      Repurpose dp_percent as display-only (not evidence of received money).
--   2. Add BEFORE UPDATE trigger that validates every status transition,
--      enforces paid_at semantics, and always bumps status_changed_at.
--   3. Update freeze_invoice_on_export to also promote draft invoices to sent
--      when the user shares/downloads them (never on preview_final).
--   4. Rename public.payments -> public.subscription_payments (user-to-iflue
--      transfer proofs, distinct from client-to-user payments which aren't
--      tracked at all), with constraints, indexes, trigger, policies, grants
--      renamed consistently. Storage bucket name stays (see comment below).
--
-- Rollback strategy: see down-migration notes in the body.
-- ============================================================================

begin;

-- ============================================================================
-- 1. invoices schema change
-- ============================================================================

-- Keep history: drop paid_amount (no partial-payment feature).
alter table public.invoices drop column if exists paid_amount;

-- Add payment-status metadata columns
alter table public.invoices
  add column if not exists paid_at           timestamptz,
  add column if not exists status_changed_at timestamptz not null default now();

-- Backfill: historical paid rows keep their updated_at as paid_at.
update public.invoices
   set paid_at = updated_at
 where status = 'paid'
   and paid_at is null;

-- And align status_changed_at with updated_at for sanity on existing rows.
update public.invoices set status_changed_at = updated_at where status_changed_at is null;

-- Enforce paid_at IFF status = 'paid' (biconditional).
alter table public.invoices
  add constraint invoices_paid_at_consistency check (
    (status = 'paid' and paid_at is not null)
    or
    (status <> 'paid' and paid_at is null)
  );

-- Document repurposed dp_percent so future readers don't mistake it for proof
-- of partial receipt.
comment on column public.invoices.dp_percent is
  'Display-only: planned down-payment percent shown on the printed invoice (e.g. "DP 50%: Rp..., sisa: Rp..."). iflue does NOT track actual money received — see paid_at.';

comment on column public.invoices.paid_at is
  'Timestamp when the user manually flipped this invoice to "paid". NULL for any non-paid status. iflue does not verify the transfer — this is the user asserting the money arrived.';

comment on column public.invoices.status_changed_at is
  'Timestamp of the latest status transition. Used for "Terkirim bulan ini" (count of invoices that moved to sent this month).';

-- Helpful index for "Lunas bulan ini" per user.
create index if not exists invoices_user_paid_at_idx
  on public.invoices (user_id, paid_at desc)
  where paid_at is not null;

-- Helpful index for "Terkirim bulan ini"
create index if not exists invoices_user_status_changed_at_idx
  on public.invoices (user_id, status_changed_at desc);


-- ============================================================================
-- 2. Status-transition trigger
-- ============================================================================
create or replace function private.invoices_before_update_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
begin
  -- Only act when status actually changes (or paid_at is being provided for a
  -- still-draft/sent row — which we also reject below to prevent inconsistency).
  if new.status is distinct from old.status then
    -- Valid transitions only
    if not (
      (old.status = 'draft' and new.status = 'sent') or
      (old.status = 'sent'  and new.status = 'paid') or
      (old.status = 'paid'  and new.status = 'sent')
    ) then
      raise exception
        'invalid invoice status transition: % -> %',
        old.status, new.status
        using errcode = '22023';
    end if;

    -- Finalized invoices can never regress to draft (sent -> paid -> sent is OK
    -- but paid -> draft and sent -> draft are blocked by the whitelist above).

    if new.status = 'paid' then
      -- Accept a user-supplied paid_at (e.g. the real transfer date), otherwise
      -- default to now(). Reject future dates — you can't be paid tomorrow.
      if new.paid_at is null then
        new.paid_at := v_now;
      elsif new.paid_at > v_now then
        raise exception 'paid_at cannot be in the future'
          using errcode = '22023';
      end if;
    else
      -- Leaving paid (paid -> sent) always clears paid_at.
      new.paid_at := null;
    end if;

    new.status_changed_at := v_now;
  else
    -- Status unchanged. Guard paid_at against drift.
    if new.status = 'paid' then
      if new.paid_at is null then
        raise exception 'paid_at cannot be nulled while status is paid'
          using errcode = '23502';
      end if;
      if new.paid_at > v_now then
        raise exception 'paid_at cannot be in the future'
          using errcode = '22023';
      end if;
    else
      if new.paid_at is not null then
        raise exception 'paid_at must be null when status is %', new.status
          using errcode = '22023';
      end if;
    end if;
  end if;

  return new;
end;
$$;

-- Runs after invoices_before_update_totals (alphabetical t_z... naming) but
-- the order does not matter: this trigger only writes status/paid_at/status_changed_at.
create trigger trg_invoices_before_update_zstatus
  before update on public.invoices
  for each row execute function private.invoices_before_update_status();


-- ============================================================================
-- 3. freeze_invoice_on_export: also promote draft -> sent for share/download
--    (preview_final NEVER changes status).
-- ============================================================================
create or replace function private.freeze_invoice_on_export()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_status public.invoice_status;
begin
  -- Finalize: set finalized_at and company_snapshot if not already set.
  update public.invoices i
     set finalized_at = coalesce(i.finalized_at, now()),
         company_snapshot = coalesce(
           i.company_snapshot,
           (select to_jsonb(c) - 'user_id' - 'created_at' - 'updated_at'
              from public.companies c where c.id = i.company_id)
         )
   where i.id = new.invoice_id and i.finalized_at is null;

  -- Only share/download promote status; preview_final is passive.
  if new.kind in ('share', 'download') then
    select status into v_old_status
      from public.invoices where id = new.invoice_id;
    if v_old_status = 'draft' then
      -- Goes through the status-transition trigger; stays valid (draft -> sent).
      update public.invoices
         set status = 'sent'
       where id = new.invoice_id;
    end if;
  end if;

  return null;
end;
$$;


-- ============================================================================
-- 4. Rename payments -> subscription_payments
-- ============================================================================

-- Drop old update trigger before rename (it references the old table name in
-- its create command, but Postgres resolves the target by OID so this is
-- actually optional — we drop & recreate to keep the trigger NAME aligned).
drop trigger if exists trg_payments_updated_at on public.payments;

-- Drop old policies (they reference the old table name).
drop policy if exists "payments_select_own"           on public.payments;
drop policy if exists "payments_select_admin"         on public.payments;
drop policy if exists "payments_insert_own_pending"   on public.payments;
drop policy if exists "payments_update_admin"         on public.payments;

-- Rename table.
alter table public.payments rename to subscription_payments;

-- Rename indexes (they inherited the old table name as prefix).
alter index if exists payments_pkey                   rename to subscription_payments_pkey;
alter index if exists payments_user_id_created_at_idx rename to subscription_payments_user_id_created_at_idx;
alter index if exists payments_status_idx             rename to subscription_payments_status_idx;

-- Rename named constraints we created in migration 01.
alter table public.subscription_payments
  rename constraint payments_amount_nonneg          to subscription_payments_amount_nonneg;
alter table public.subscription_payments
  rename constraint payments_feature_len            to subscription_payments_feature_len;
alter table public.subscription_payments
  rename constraint payments_verify_consistency     to subscription_payments_verify_consistency;

-- Recreate trigger under the new name on the new table.
create trigger trg_subscription_payments_updated_at
  before update on public.subscription_payments
  for each row execute function private.set_updated_at();

-- Recreate RLS policies with new names, same semantics.
create policy "subscription_payments_select_own"
  on public.subscription_payments for select to authenticated
  using (user_id = (select auth.uid()));

create policy "subscription_payments_select_admin"
  on public.subscription_payments for select to authenticated
  using (public.is_admin());

create policy "subscription_payments_insert_own_pending"
  on public.subscription_payments for insert to authenticated
  with check (
    user_id     = (select auth.uid())
    and status  = 'pending'
    and verified_by is null
    and verified_at is null
  );

create policy "subscription_payments_update_admin"
  on public.subscription_payments for update to authenticated
  using      (public.is_admin())
  with check (public.is_admin());

-- Re-grant to authenticated (grants survive table rename, but we're explicit).
grant select, insert, update on public.subscription_payments to authenticated;

-- Update the table comment.
comment on table public.subscription_payments is
  'Transfer proofs for USER-to-iflue subscription payments (not client-to-user). Users INSERT own pending rows; admin verifies via UPDATE. Bucket name storage.payment-proofs is kept as-is for historical parity.';

commit;
