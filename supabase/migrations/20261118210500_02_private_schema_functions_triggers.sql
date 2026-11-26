-- Migration 02: Private schema, helper functions, triggers
-- Private schema is excluded from Data API (Supabase excludes non-public schemas by default)

begin;

create schema if not exists private;

-- Lock down private schema
revoke all on schema private from public;
grant usage on schema private to postgres;

-- ============================================================================
-- Config functions (row limits & quota) — easy to tweak in one place
-- ============================================================================
create function private.config_companies_max()        returns int language sql immutable as $$ select 5    $$;
create function private.config_clients_max()          returns int language sql immutable as $$ select 500  $$;
create function private.config_rate_card_items_max()  returns int language sql immutable as $$ select 100  $$;
create function private.config_invoice_items_max()    returns int language sql immutable as $$ select 50   $$;
create function private.config_invoice_quota()        returns int language sql immutable as $$ select 10   $$;

-- ============================================================================
-- is_admin() — public (used in RLS policies on payments)
-- ============================================================================
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

-- ============================================================================
-- Generic updated_at trigger
-- ============================================================================
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at         before update on public.profiles        for each row execute function private.set_updated_at();
create trigger trg_companies_updated_at        before update on public.companies       for each row execute function private.set_updated_at();
create trigger trg_clients_updated_at          before update on public.clients         for each row execute function private.set_updated_at();
create trigger trg_rate_card_items_updated_at  before update on public.rate_card_items for each row execute function private.set_updated_at();
create trigger trg_invoices_updated_at         before update on public.invoices        for each row execute function private.set_updated_at();
create trigger trg_invoice_items_updated_at    before update on public.invoice_items   for each row execute function private.set_updated_at();
create trigger trg_subscriptions_updated_at    before update on public.subscriptions   for each row execute function private.set_updated_at();
create trigger trg_payments_updated_at         before update on public.payments        for each row execute function private.set_updated_at();

-- ============================================================================
-- Profile auto-create on auth.users insert
-- ============================================================================
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

-- ============================================================================
-- Row limit triggers
-- ============================================================================
create function private.enforce_row_limit_companies()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.companies where user_id = new.user_id) >= private.config_companies_max() then
    raise exception 'companies limit (%) reached for user', private.config_companies_max() using errcode = '23514';
  end if;
  return new;
end; $$;
create trigger trg_companies_row_limit before insert on public.companies for each row execute function private.enforce_row_limit_companies();

create function private.enforce_row_limit_clients()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.clients where user_id = new.user_id) >= private.config_clients_max() then
    raise exception 'clients limit (%) reached for user', private.config_clients_max() using errcode = '23514';
  end if;
  return new;
end; $$;
create trigger trg_clients_row_limit before insert on public.clients for each row execute function private.enforce_row_limit_clients();

create function private.enforce_row_limit_rate_card_items()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.rate_card_items where user_id = new.user_id) >= private.config_rate_card_items_max() then
    raise exception 'rate_card_items limit (%) reached for user', private.config_rate_card_items_max() using errcode = '23514';
  end if;
  return new;
end; $$;
create trigger trg_rate_card_items_row_limit before insert on public.rate_card_items for each row execute function private.enforce_row_limit_rate_card_items();

create function private.enforce_row_limit_invoice_items()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.invoice_items where invoice_id = new.invoice_id) >= private.config_invoice_items_max() then
    raise exception 'invoice_items limit (%) reached for invoice', private.config_invoice_items_max() using errcode = '23514';
  end if;
  return new;
end; $$;
create trigger trg_invoice_items_row_limit before insert on public.invoice_items for each row execute function private.enforce_row_limit_invoice_items();

-- ============================================================================
-- Invoice totals recompute
-- ============================================================================
create function private.recompute_invoice_totals(p_invoice_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_inv              public.invoices%rowtype;
  v_subtotal         bigint;
  v_discount_amount  bigint;
  v_tax_amount       bigint;
  v_total            bigint;
begin
  select * into v_inv from public.invoices where id = p_invoice_id;
  if not found then return; end if;

  select coalesce(sum(greatest((quantity * unit_price)::bigint - discount_value, 0)), 0)::bigint
    into v_subtotal
    from public.invoice_items where invoice_id = p_invoice_id;

  v_discount_amount := case
    when v_inv.discount_type = 'percent' then floor(v_subtotal * v_inv.discount_value / 100.0)::bigint
    when v_inv.discount_type = 'amount'  then least(v_inv.discount_value, v_subtotal)
    else 0
  end;

  v_tax_amount := case
    when v_inv.tax_enabled then floor(greatest(v_subtotal - v_discount_amount, 0) * v_inv.tax_rate / 100.0)::bigint
    else 0
  end;

  v_total := greatest(v_subtotal - v_discount_amount, 0) + v_tax_amount;

  update public.invoices
  set subtotal        = v_subtotal,
      discount_amount = v_discount_amount,
      tax_amount      = v_tax_amount,
      total           = v_total
  where id = p_invoice_id;
end;
$$;

-- invoice_items change → recompute parent totals
create function private.invoice_items_after_change()
returns trigger
language plpgsql
set search_path = ''
as $$
declare v_invoice_id uuid;
begin
  v_invoice_id := coalesce(new.invoice_id, old.invoice_id);
  perform private.recompute_invoice_totals(v_invoice_id);
  return null;
end;
$$;
create trigger trg_invoice_items_after_change
after insert or update or delete on public.invoice_items
for each row execute function private.invoice_items_after_change();

-- invoice discount/tax changes → recompute totals inline (BEFORE UPDATE)
create function private.invoices_before_update_totals()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_subtotal         bigint;
  v_discount_amount  bigint;
  v_tax_amount       bigint;
begin
  if old.discount_type    is distinct from new.discount_type
    or old.discount_value is distinct from new.discount_value
    or old.tax_enabled    is distinct from new.tax_enabled
    or old.tax_rate       is distinct from new.tax_rate then

    select coalesce(sum(greatest((quantity * unit_price)::bigint - discount_value, 0)), 0)::bigint
      into v_subtotal
      from public.invoice_items where invoice_id = new.id;

    v_discount_amount := case
      when new.discount_type = 'percent' then floor(v_subtotal * new.discount_value / 100.0)::bigint
      when new.discount_type = 'amount'  then least(new.discount_value, v_subtotal)
      else 0
    end;
    v_tax_amount := case
      when new.tax_enabled then floor(greatest(v_subtotal - v_discount_amount, 0) * new.tax_rate / 100.0)::bigint
      else 0
    end;
    new.subtotal        := v_subtotal;
    new.discount_amount := v_discount_amount;
    new.tax_amount      := v_tax_amount;
    new.total           := greatest(v_subtotal - v_discount_amount, 0) + v_tax_amount;
  end if;
  return new;
end;
$$;
create trigger trg_invoices_before_update_totals
before update on public.invoices
for each row execute function private.invoices_before_update_totals();

-- ============================================================================
-- invoices BEFORE INSERT: auto-number + snapshot company
-- ============================================================================
create function private.invoices_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_prefix text;
  v_num    int;
  v_comp   public.companies%rowtype;
begin
  -- Atomic allocation of number via UPDATE ... RETURNING on companies.next_number
  if new.number is null then
    update public.companies
       set next_number = next_number + 1
     where id = new.company_id and user_id = new.user_id
    returning invoice_prefix, next_number - 1
      into v_prefix, v_num;
    if v_num is null then
      raise exception 'company not found or not owned by user' using errcode = 'P0002';
    end if;
    new.number := v_prefix || lpad(v_num::text, 4, '0');
  end if;

  -- Snapshot company (if caller did not provide one)
  if new.company_snapshot is null then
    select * into v_comp from public.companies where id = new.company_id and user_id = new.user_id;
    if found then
      new.company_snapshot := to_jsonb(v_comp) - 'created_at' - 'updated_at';
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_invoices_before_insert
before insert on public.invoices
for each row execute function private.invoices_before_insert();

-- ============================================================================
-- Prevent user from flipping is_admin on their own profile
-- ============================================================================
create function private.profiles_guard_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_admin is distinct from new.is_admin and auth.uid() is not null then
    -- authenticated user cannot change is_admin; only service_role (where auth.uid() is null) can
    raise exception 'is_admin cannot be modified by this role' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger trg_profiles_guard_admin
before update on public.profiles
for each row execute function private.profiles_guard_admin();

-- ============================================================================
-- Public RPCs: record_invoice_export, get_invoice_quota
-- ============================================================================
create function public.record_invoice_export(
  p_invoice_id uuid,
  p_kind public.export_kind
)
returns jsonb
language plpgsql
security definer
set search_path = ''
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

  -- Caller must own the invoice (never trust a user_id parameter)
  if not exists (select 1 from public.invoices where id = p_invoice_id and user_id = v_user) then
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

  if exists (
    select 1 from public.invoice_exports
    where user_id = v_user and invoice_id = p_invoice_id and created_at >= v_period_start
  ) then
    v_already := true;
  end if;

  select count(distinct invoice_id) into v_used
    from public.invoice_exports
   where user_id = v_user and created_at >= v_period_start;

  if not v_unlimited and not v_already and v_used >= v_limit then
    return jsonb_build_object(
      'allowed', false, 'used', v_used, 'limit', v_limit, 'unlimited', v_unlimited
    );
  end if;

  insert into public.invoice_exports (user_id, invoice_id, kind)
  values (v_user, p_invoice_id, p_kind);

  if not v_already then
    v_used := v_used + 1;
  end if;

  return jsonb_build_object(
    'allowed', true, 'used', v_used, 'limit', v_limit, 'unlimited', v_unlimited
  );
end;
$$;

create function public.get_invoice_quota()
returns jsonb
language plpgsql
security definer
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

-- Grants on the RPCs are set in migration 03 (after full revoke).

commit;
