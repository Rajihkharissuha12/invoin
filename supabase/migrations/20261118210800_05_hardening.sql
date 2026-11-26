-- Migration 05: Hardening
--   - Event trigger that auto-enables RLS on new public tables (safety net)
--   - Extra revokes on future objects
--   - Comment labels

begin;

-- ============================================================================
-- Event trigger: force RLS on any CREATE TABLE in public
-- ============================================================================
create function private.enforce_rls_on_new_tables()
returns event_trigger
language plpgsql
set search_path = ''
as $$
declare
  obj        record;
  v_schema   text;
begin
  for obj in
    select * from pg_event_trigger_ddl_commands()
    where command_tag = 'CREATE TABLE' and object_type = 'table'
  loop
    select n.nspname
      into v_schema
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where c.oid = obj.objid;
    if v_schema = 'public' then
      execute format('alter table %s enable row level security', obj.object_identity);
      execute format('alter table %s force  row level security', obj.object_identity);
    end if;
  end loop;
end;
$$;

create event trigger auto_enable_rls_on_new_tables
  on ddl_command_end
  when tag in ('CREATE TABLE')
  execute function private.enforce_rls_on_new_tables();

-- ============================================================================
-- Belt-and-braces: strip anon from storage.buckets metadata if anything granted
-- ============================================================================
revoke all on storage.buckets from anon;

-- ============================================================================
-- Labels / comments for the dashboard
-- ============================================================================
comment on table public.profiles         is 'Mirror of auth.users (1:1). is_admin writable only via service role.';
comment on table public.companies        is 'User business profile (UI: "Profil bisnis"). Max 5 per user.';
comment on table public.clients          is 'User contacts billed via WhatsApp. Max 500 per user.';
comment on table public.rate_card_items  is 'Default-price catalog items. Max 100 per user.';
comment on table public.invoices         is 'Invoices owned by user. Number auto-assigned per company (prefix+next_number).';
comment on table public.invoice_items    is 'Line items of invoice (max 50 per invoice). Totals recomputed via trigger.';
comment on table public.invoice_exports  is 'Export audit for quota accounting. Insert only via record_invoice_export().';
comment on table public.subscriptions    is 'Entitlements. Writes allowed only from service role.';
comment on table public.payments         is 'Transfer proofs. Users INSERT own pending; admin verifies.';

comment on function public.record_invoice_export(uuid, public.export_kind)
  is 'RPC: logs an export event for the caller''s invoice; enforces 10/month unless subscribed. Returns {allowed, used, limit, unlimited}.';
comment on function public.get_invoice_quota()
  is 'RPC: returns {used, limit, unlimited} for current month (Asia/Jakarta).';
comment on function public.is_admin()
  is 'Returns true if caller row in profiles has is_admin=true.';

commit;
