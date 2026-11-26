-- Migration 11: quota check RPC (no side effects)
-- ============================================================================
-- Purpose: let the UI ask "is sending this invoice allowed right now, and will
-- it count against the quota?" WITHOUT burning a counter or triggering any
-- state change. The answer drives the "Kuota habis" screen in the send flow.
--
-- Response shape: { allowed, already_counted, used, limit, unlimited }
--   - unlimited  : user is on an active paid subscription
--   - used       : distinct invoices exported this (Jakarta) month so far
--   - limit      : current free-tier cap (10)
--   - already_counted : this invoice was already exported this month, so a
--                       repeat send does NOT advance `used`
--   - allowed    : unlimited OR already_counted OR used < limit
--
-- SECURITY DEFINER so it can read subscriptions / invoice_exports uniformly,
-- but it requires auth.uid() and never trusts a user_id parameter.
-- ============================================================================

begin;

create or replace function public.check_invoice_quota(p_invoice_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_user         uuid := auth.uid();
  v_period_start timestamptz;
  v_used         int;
  v_limit        int := private.config_invoice_quota();
  v_unlimited    boolean := false;
  v_already      boolean := false;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  -- Ownership check — do not reveal the existence of other users' invoices.
  if not exists (
    select 1 from public.invoices where id = p_invoice_id and user_id = v_user
  ) then
    raise exception 'invoice not found for user' using errcode = 'P0002';
  end if;

  v_period_start := (date_trunc('month', (now() at time zone 'Asia/Jakarta'))) at time zone 'Asia/Jakarta';

  if exists (
    select 1 from public.subscriptions
    where user_id = v_user and feature_key = 'invoice'
      and status = 'active' and ends_at > now()
  ) then
    v_unlimited := true;
  end if;

  v_already := exists (
    select 1 from public.invoice_exports
    where user_id = v_user and invoice_id = p_invoice_id and created_at >= v_period_start
  );

  select count(distinct invoice_id) into v_used
    from public.invoice_exports
   where user_id = v_user and created_at >= v_period_start;

  return jsonb_build_object(
    'allowed', v_unlimited or v_already or v_used < v_limit,
    'already_counted', v_already,
    'used', v_used,
    'limit', v_limit,
    'unlimited', v_unlimited
  );
end;
$$;

revoke all on function public.check_invoice_quota(uuid) from public, anon;
grant execute on function public.check_invoice_quota(uuid) to authenticated;

comment on function public.check_invoice_quota(uuid) is
  'Read-only quota probe. Returns {allowed, already_counted, used, limit, unlimited} for the caller''s invoice WITHOUT recording an export. Use before kicking off the send flow so the user sees a dead-end instead of a half-generated PDF.';

commit;
