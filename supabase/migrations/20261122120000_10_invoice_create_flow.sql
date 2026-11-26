-- Migration 10: invoice-create flow — defer numbering, atomic save RPC
-- ============================================================================
-- Changes:
--   1. invoices_before_insert: STOP allocating `number` eagerly. Drafts now
--      hold NULL number and the next_number counter is untouched until freeze.
--      Reasoning: eager allocation burns counters on abandoned drafts, creating
--      visible gaps in the user's printed numbering ("INV-0004 but what about
--      0002, 0003 that I started and deleted?").
--   2. freeze_invoice_on_export: atomically allocates the number at freeze time
--      (first share/download). Also keeps the status promotion logic from
--      migration 09.
--   3. New RPC: public.preview_next_invoice_number(company_id uuid) — peek
--      value without consuming the counter, for the "nomor yang akan datang"
--      preview in the wizard. RLS-aware: only the owner of the company sees it.
--   4. New RPC: public.save_invoice_draft(invoice_id uuid, payload jsonb) —
--      atomic draft save. Replaces invoice_items, updates invoice fields, and
--      lets the existing trigger stack recompute totals. SECURITY INVOKER so
--      RLS enforces ownership. Rejects writes on finalized invoices.
--
-- No destructive schema changes. Existing drafts that happen to already hold a
-- number keep it (they were burned by the old trigger; no migration).
-- ============================================================================

begin;

-- ============================================================================
-- 1. Rewrite BEFORE INSERT on invoices: stop allocating number
-- ============================================================================
create or replace function private.invoices_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_comp public.companies%rowtype;
begin
  -- Snapshot the company so historical printouts survive later edits.
  if new.company_snapshot is null then
    select * into v_comp
      from public.companies
     where id = new.company_id and user_id = new.user_id;
    if found then
      new.company_snapshot := to_jsonb(v_comp) - 'created_at' - 'updated_at';
    end if;
  end if;

  -- Intentionally DO NOT allocate new.number here. The counter is bumped at
  -- freeze time (see freeze_invoice_on_export) so abandoned drafts don't
  -- waste numbers. A user-supplied number (manual override) passes through
  -- and is enforced unique by the UNIQUE(company_id, number) constraint.
  return new;
end;
$$;

-- ============================================================================
-- 2. Rewrite freeze_invoice_on_export: allocate number + status promotion.
-- ============================================================================
create or replace function private.freeze_invoice_on_export()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv        public.invoices%rowtype;
  v_prefix     text;
  v_next       int;
  v_new_number text;
begin
  select * into v_inv from public.invoices where id = new.invoice_id;
  if not found then return null; end if;

  -- (A) Finalize + snapshot if not already set.
  if v_inv.finalized_at is null then
    update public.invoices i
       set finalized_at = coalesce(i.finalized_at, now()),
           company_snapshot = coalesce(
             i.company_snapshot,
             (select to_jsonb(c) - 'user_id' - 'created_at' - 'updated_at'
                from public.companies c where c.id = i.company_id)
           )
     where i.id = new.invoice_id and i.finalized_at is null;
  end if;

  -- (B) Number allocation + status promotion ONLY for share/download.
  --     preview_final is passive: it finalizes the layout but does not burn
  --     a number or change status.
  if new.kind in ('share', 'download') then
    if v_inv.number is null then
      for i in 1..100 loop
        update public.companies
           set next_number = next_number + 1
         where id = v_inv.company_id and user_id = v_inv.user_id
        returning invoice_prefix, next_number - 1
          into v_prefix, v_next;
        if v_next is null then
          raise exception 'company not found for invoice numbering'
            using errcode = 'P0002';
        end if;
        v_new_number := v_prefix || lpad(v_next::text, 4, '0');
        -- Try to claim it. If a manual number matches, UPDATE raises 23505
        -- and we loop to the next number.
        begin
          update public.invoices
             set number = v_new_number
           where id = new.invoice_id;
          exit;
        exception when unique_violation then
          -- Loop.
        end;
      end loop;
      if v_new_number is null then
        raise exception 'could not allocate unique invoice number after 100 tries'
          using errcode = '40001';
      end if;
    end if;

    -- Promote draft → sent (goes through the status-transition trigger).
    select status into v_inv.status from public.invoices where id = new.invoice_id;
    if v_inv.status = 'draft' then
      update public.invoices set status = 'sent' where id = new.invoice_id;
    end if;
  end if;

  return null;
end;
$$;

-- ============================================================================
-- 3. RPC: preview_next_invoice_number
--    Shows "{prefix}0003" without consuming the counter. Readable by the
--    company's owner only (SECURITY INVOKER + RLS on companies).
-- ============================================================================
create or replace function public.preview_next_invoice_number(p_company_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
stable
as $$
  select case
    when c.id is null then null
    else jsonb_build_object(
      'prefix', c.invoice_prefix,
      'next',   c.next_number,
      'preview', c.invoice_prefix || lpad(c.next_number::text, 4, '0')
    )
  end
  from public.companies c
  where c.id = p_company_id;
$$;

revoke all on function public.preview_next_invoice_number(uuid) from public, anon;
grant execute on function public.preview_next_invoice_number(uuid) to authenticated;

comment on function public.preview_next_invoice_number(uuid) is
  'Returns {prefix, next, preview} for the next auto-allocated invoice number on this company. Does NOT consume the counter. RLS on public.companies gates access.';


-- ============================================================================
-- 4. RPC: save_invoice_draft — atomic save of a draft + its items.
-- ============================================================================
create or replace function public.save_invoice_draft(
  p_invoice_id uuid,
  p_payload    jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_inv public.invoices%rowtype;
  v_item jsonb;
  v_pos int := 0;
begin
  -- RLS on public.invoices enforces ownership. If the invoice is finalized,
  -- reject content edits (status/paid_at are handled elsewhere).
  select * into v_inv from public.invoices where id = p_invoice_id;
  if not found then
    raise exception 'invoice not found or not accessible'
      using errcode = 'P0002';
  end if;
  if v_inv.finalized_at is not null then
    raise exception 'invoice is finalized; use duplicate-as-draft to revise'
      using errcode = '55000';
  end if;

  -- (A) Update invoice scalar fields. Only overwrite columns present in the
  --     payload (treat missing keys as "keep previous value").
  update public.invoices i
     set
       client_id           = coalesce((p_payload->>'client_id')::uuid, i.client_id),
       company_id          = coalesce((p_payload->>'company_id')::uuid, i.company_id),
       number              = case when p_payload ? 'number'
                                  then nullif(p_payload->>'number', '')
                                  else i.number end,
       issue_date          = coalesce((p_payload->>'issue_date')::date, i.issue_date),
       due_date            = case when p_payload ? 'due_date'
                                  then nullif(p_payload->>'due_date','')::date
                                  else i.due_date end,
       tax_enabled         = coalesce((p_payload->>'tax_enabled')::boolean, i.tax_enabled),
       tax_rate            = coalesce((p_payload->>'tax_rate')::numeric, i.tax_rate),
       discount_type       = case when p_payload ? 'discount_type'
                                  then nullif(p_payload->>'discount_type','')::public.discount_type
                                  else i.discount_type end,
       discount_value      = coalesce((p_payload->>'discount_value')::bigint, i.discount_value),
       dp_percent          = coalesce((p_payload->>'dp_percent')::numeric, i.dp_percent),
       notes               = case when p_payload ? 'notes'
                                  then nullif(p_payload->>'notes','')
                                  else i.notes end,
       payment_terms       = case when p_payload ? 'payment_terms'
                                  then nullif(p_payload->>'payment_terms','')
                                  else i.payment_terms end,
       template_version_id = coalesce((p_payload->>'template_version_id')::uuid, i.template_version_id),
       layout_config       = coalesce(p_payload->'layout_config', i.layout_config)
   where i.id = p_invoice_id;

  -- (B) Replace invoice_items if 'items' is provided. Otherwise leave as is.
  if p_payload ? 'items' then
    delete from public.invoice_items where invoice_id = p_invoice_id;
    for v_item in select * from jsonb_array_elements(p_payload->'items') loop
      insert into public.invoice_items
        (user_id, invoice_id, position, name, platform, quantity, unit_price, discount_value)
      values
        (
          v_inv.user_id,
          p_invoice_id,
          v_pos,
          coalesce(v_item->>'name', 'Item'),
          nullif(v_item->>'platform', ''),
          coalesce((v_item->>'quantity')::numeric, 1),
          coalesce((v_item->>'unit_price')::bigint, 0),
          coalesce((v_item->>'discount_value')::bigint, 0)
        );
      v_pos := v_pos + 1;
    end loop;
  end if;

  -- (C) Return the up-to-date totals (recomputed by triggers).
  select * into v_inv from public.invoices where id = p_invoice_id;
  return jsonb_build_object(
    'id',              v_inv.id,
    'subtotal',        v_inv.subtotal,
    'discount_amount', v_inv.discount_amount,
    'tax_amount',      v_inv.tax_amount,
    'total',           v_inv.total,
    'updated_at',      v_inv.updated_at
  );
end;
$$;

revoke all on function public.save_invoice_draft(uuid, jsonb) from public, anon;
grant execute on function public.save_invoice_draft(uuid, jsonb) to authenticated;

comment on function public.save_invoice_draft(uuid, jsonb) is
  'Atomic draft save: updates invoice scalar fields and (optionally) replaces invoice_items. SECURITY INVOKER so RLS enforces ownership. Finalized invoices cannot be edited through this RPC — use the duplicate-as-draft flow.';

commit;
