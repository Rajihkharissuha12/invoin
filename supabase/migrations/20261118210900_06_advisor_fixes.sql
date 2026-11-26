-- Migration 06: Advisor fixes
--  * Pin search_path='' on the config_* immutables (lint 0011)
--  * Collapse the two payments SELECT policies into one (lint multiple_permissive_policies)
--  * Add composite indexes covering the (col, user_id) composite FKs
--  * Index payments.verified_by

begin;

-- ============================================================================
-- Harden immutable config functions
-- ============================================================================
create or replace function private.config_companies_max()        returns int language sql immutable set search_path = '' as $$ select 5    $$;
create or replace function private.config_clients_max()          returns int language sql immutable set search_path = '' as $$ select 500  $$;
create or replace function private.config_rate_card_items_max()  returns int language sql immutable set search_path = '' as $$ select 100  $$;
create or replace function private.config_invoice_items_max()    returns int language sql immutable set search_path = '' as $$ select 50   $$;
create or replace function private.config_invoice_quota()        returns int language sql immutable set search_path = '' as $$ select 10   $$;

-- ============================================================================
-- Downgrade read-only RPCs to SECURITY INVOKER
--   is_admin() and get_invoice_quota() only read rows the caller already has
--   SELECT permission on (profiles RLS allows own row; invoice_exports and
--   subscriptions RLS allow own rows). SECURITY DEFINER was unnecessary.
--   record_invoice_export() STAYS SECURITY DEFINER because it inserts into
--   invoice_exports, which has no INSERT grant to `authenticated`.
-- ============================================================================
create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.get_invoice_quota()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user         uuid := auth.uid();
  v_period_start timestamptz;
  v_used         int;
  v_limit        int := private.config_invoice_quota();
  v_unlimited    boolean := false;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  v_period_start := (date_trunc('month', (now() at time zone 'Asia/Jakarta'))) at time zone 'Asia/Jakarta';
  if exists (
    select 1 from public.subscriptions
    where user_id = v_user and feature_key = 'invoice'
      and status = 'active' and ends_at > now()
  ) then
    v_unlimited := true;
  end if;
  select count(distinct invoice_id) into v_used
    from public.invoice_exports
   where user_id = v_user and created_at >= v_period_start;
  return jsonb_build_object('used', v_used, 'limit', v_limit, 'unlimited', v_unlimited);
end;
$$;

-- ============================================================================
-- Collapse payments SELECT policies
-- ============================================================================
drop policy if exists "payments_select_own"   on public.payments;
drop policy if exists "payments_select_admin" on public.payments;

create policy "payments_select"
  on public.payments for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- ============================================================================
-- FK-covering indexes
-- ============================================================================
create index if not exists invoices_company_user_idx       on public.invoices        (company_id, user_id);
create index if not exists invoices_client_user_idx        on public.invoices        (client_id,  user_id);
create index if not exists invoice_items_invoice_user_idx  on public.invoice_items   (invoice_id, user_id);
create index if not exists invoice_exports_invoice_user_idx on public.invoice_exports (invoice_id, user_id);
create index if not exists payments_verified_by_idx        on public.payments        (verified_by);

-- Drop single-column indexes now covered by the composite leading column
drop index if exists public.invoices_company_id_idx;
drop index if exists public.invoices_client_id_idx;
drop index if exists public.invoice_exports_invoice_id_idx;

commit;
