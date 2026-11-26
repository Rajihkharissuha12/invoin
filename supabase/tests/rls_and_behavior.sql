-- Comprehensive RLS + behavior test suite for iflue
-- Runs as superuser via Management API. Uses SET LOCAL ROLE + set_config to simulate users.
-- UIDs are injected by shell (printf-style %A %B %ADMIN tokens).

begin;

-- Reset any prior test data
delete from public.payments        where user_id in ('__A__','__B__','__ADMIN__');
delete from public.subscriptions   where user_id in ('__A__','__B__','__ADMIN__');
delete from public.invoice_exports where user_id in ('__A__','__B__','__ADMIN__');
delete from public.invoice_items   where user_id in ('__A__','__B__','__ADMIN__');
delete from public.invoices        where user_id in ('__A__','__B__','__ADMIN__');
delete from public.rate_card_items where user_id in ('__A__','__B__','__ADMIN__');
delete from public.clients         where user_id in ('__A__','__B__','__ADMIN__');
delete from public.companies       where user_id in ('__A__','__B__','__ADMIN__');

drop table if exists pg_temp.results;
create temp table results (seq serial, name text, status text, detail text);
-- temp table is owned by postgres; let the switched-in `authenticated` role write test outcomes
grant insert, select on pg_temp.results to authenticated;
grant usage, select on all sequences in schema pg_temp to authenticated;

-- Helper: authenticate as given UID and run a SQL block safely
create or replace function pg_temp.as_user(p_uid uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid::text, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
end;$$;

create or replace function pg_temp.reset_role() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;$$;

-- ============================================================================
-- R0: superuser creates minimal seed owned by A: 1 company, 1 client
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid;
begin
  insert into public.companies (user_id, name, invoice_prefix) values ('__A__', 'Studio A', 'INV-A-') returning id into v_co;
  insert into public.clients   (user_id, name, whatsapp)      values ('__A__', 'Brand One', '+628123456789');
  insert into public.companies (user_id, name, invoice_prefix) values ('__B__', 'Studio B', 'INV-B-');
  insert into public.clients   (user_id, name, whatsapp)      values ('__B__', 'Brand Two', '+628987654321');
  insert into results(name,status,detail) values ('R0_seed','PASS','companies+clients for A and B inserted');
end$$;

-- ============================================================================
-- R1: User A inserts invoice using their own company+client → should succeed
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv uuid; v_num text;
begin
  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  insert into public.invoices (user_id, company_id, client_id)
  values ('__A__', v_co, v_cl)
  returning id, number into v_inv, v_num;
  insert into results values (default,'R1_own_invoice','PASS','invoice number=' || v_num);
  perform pg_temp.reset_role();
exception when others then
  insert into results values (default,'R1_own_invoice','FAIL', SQLERRM);
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R2: User A tries to use B's company_id → should fail (composite FK)
-- ============================================================================
do $$
declare v_b_co uuid; v_a_cl uuid;
begin
  perform pg_temp.as_user('__A__');
  select id into v_b_co from public.companies where user_id = '__B__' limit 1;  -- RLS filters this to nothing for A
  -- fall back: superuser lookup via reset
  if v_b_co is null then
    perform pg_temp.reset_role();
    select id into v_b_co from public.companies where user_id = '__B__' limit 1;
    perform pg_temp.as_user('__A__');
  end if;
  select id into v_a_cl from public.clients where user_id = '__A__' limit 1;
  begin
    insert into public.invoices (user_id, company_id, client_id)
    values ('__A__', v_b_co, v_a_cl);
    insert into results values (default,'R2_cross_user_company','FAIL','insert unexpectedly succeeded');
  exception when others then
    insert into results values (default,'R2_cross_user_company','PASS','blocked: ' || sqlstate || ' ' || SQLERRM);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R3: User B SELECT all invoices → sees 0 (A's invoice is hidden)
-- ============================================================================
do $$
declare v_cnt int;
begin
  perform pg_temp.as_user('__B__');
  select count(*) into v_cnt from public.invoices;
  if v_cnt = 0 then
    insert into results values (default,'R3_B_sees_zero_invoices','PASS','count=0');
  else
    insert into results values (default,'R3_B_sees_zero_invoices','FAIL','count=' || v_cnt);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R4: User B UPDATE on A's company → 0 rows affected (RLS filters)
-- ============================================================================
do $$
declare v_rows int;
begin
  perform pg_temp.as_user('__B__');
  update public.companies set name = 'HACKED' where user_id = '__A__';
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    insert into results values (default,'R4_B_cannot_update_A','PASS','rows=0');
  else
    insert into results values (default,'R4_B_cannot_update_A','FAIL','rows=' || v_rows);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R5: User B INSERT invoice with user_id=A (spoofed) → fail RLS WITH CHECK
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid;
begin
  perform pg_temp.reset_role();
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  perform pg_temp.as_user('__B__');
  begin
    insert into public.invoices (user_id, company_id, client_id) values ('__A__', v_co, v_cl);
    insert into results values (default,'R5_B_spoof_userid','FAIL','insert succeeded');
  exception when others then
    insert into results values (default,'R5_B_spoof_userid','PASS','blocked: ' || sqlstate);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R6: Invoice items totals recompute
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv uuid; v_sub bigint; v_tot bigint;
begin
  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  insert into public.invoices (user_id, company_id, client_id, tax_enabled, tax_rate)
    values ('__A__', v_co, v_cl, true, 11) returning id into v_inv;
  insert into public.invoice_items (user_id, invoice_id, name, quantity, unit_price)
    values ('__A__', v_inv, 'Reel IG', 2, 500000);
  insert into public.invoice_items (user_id, invoice_id, name, quantity, unit_price, discount_value)
    values ('__A__', v_inv, 'Story IG', 3, 100000, 50000);
  select subtotal, total into v_sub, v_tot from public.invoices where id = v_inv;
  -- subtotal = 2*500000 + (3*100000 - 50000) = 1000000 + 250000 = 1250000
  -- tax = 11% * 1250000 = 137500 → total = 1387500
  if v_sub = 1250000 and v_tot = 1387500 then
    insert into results values (default,'R6_totals_recompute','PASS','sub=1250000 total=1387500');
  else
    insert into results values (default,'R6_totals_recompute','FAIL','sub='||v_sub||' total='||v_tot);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R7: Quota: 10 exports allowed, 11th blocked
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv uuid; i int; v_resp jsonb; v_allowed boolean; v_used int;
begin
  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  -- create 11 invoices and export each once
  for i in 1..11 loop
    insert into public.invoices (user_id, company_id, client_id)
      values ('__A__', v_co, v_cl) returning id into v_inv;
    v_resp := public.record_invoice_export(v_inv, 'share'::public.export_kind);
    v_allowed := (v_resp->>'allowed')::boolean;
    v_used    := (v_resp->>'used')::int;
    if i <= 10 and not v_allowed then
      insert into results values (default,'R7_quota_'||i,'FAIL','allowed=false early at '||i||' used='||v_used);
      exit;
    end if;
    if i = 11 and v_allowed then
      insert into results values (default,'R7_quota_11','FAIL','11th allowed');
      exit;
    end if;
  end loop;
  insert into results values (default,'R7_quota_limit','PASS','10 allowed, 11th blocked');
  perform pg_temp.reset_role();
exception when others then
  insert into results values (default,'R7_quota_limit','FAIL',SQLERRM);
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R8: Re-exporting an already-counted invoice does NOT bump used
-- ============================================================================
do $$
declare v_inv uuid; v_resp jsonb; v_used_before int; v_used_after int;
begin
  perform pg_temp.as_user('__A__');
  v_resp := public.get_invoice_quota();
  v_used_before := (v_resp->>'used')::int;
  select invoice_id into v_inv
    from public.invoice_exports where user_id = '__A__' order by created_at limit 1;
  v_resp := public.record_invoice_export(v_inv, 'download'::public.export_kind);
  v_used_after := (v_resp->>'used')::int;
  if (v_resp->>'allowed')::boolean and v_used_after = v_used_before then
    insert into results values (default,'R8_reexport_no_bump','PASS','used stayed at '||v_used_before);
  else
    insert into results values (default,'R8_reexport_no_bump','FAIL','before='||v_used_before||' after='||v_used_after||' allowed='||(v_resp->>'allowed'));
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R9: Activate subscription → 11th invoice export now allowed
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv uuid; v_resp jsonb;
begin
  perform pg_temp.reset_role();
  insert into public.subscriptions (user_id, feature_key, starts_at, ends_at, status)
    values ('__A__', 'invoice', now()-interval '1 day', now()+interval '30 days', 'active');

  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  insert into public.invoices (user_id, company_id, client_id) values ('__A__', v_co, v_cl) returning id into v_inv;
  v_resp := public.record_invoice_export(v_inv, 'share'::public.export_kind);
  if (v_resp->>'allowed')::boolean and (v_resp->>'unlimited')::boolean then
    insert into results values (default,'R9_subscription_unlimited','PASS',v_resp::text);
  else
    insert into results values (default,'R9_subscription_unlimited','FAIL',v_resp::text);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R10: Numbering concurrency-ish: insert 10 invoices rapidly, all numbers unique
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; i int; v_cnt int;
begin
  perform pg_temp.reset_role();
  -- Create fresh company for a clean sequence
  insert into public.companies (user_id, name, invoice_prefix) values ('__A__', 'Studio A2', 'SEQ-');
  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' and invoice_prefix = 'SEQ-' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  for i in 1..10 loop
    insert into public.invoices (user_id, company_id, client_id) values ('__A__', v_co, v_cl);
  end loop;
  select count(distinct number) into v_cnt from public.invoices where company_id = v_co;
  if v_cnt = 10 then
    insert into results values (default,'R10_number_uniqueness','PASS','10 unique numbers');
  else
    insert into results values (default,'R10_number_uniqueness','FAIL','distinct count = '||v_cnt);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R11: Row limit — 51st invoice_item on one invoice must fail
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv uuid; i int;
begin
  perform pg_temp.reset_role();
  insert into public.companies (user_id, name, invoice_prefix) values ('__A__', 'Studio Items', 'IT-');
  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' and invoice_prefix = 'IT-' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  insert into public.invoices (user_id, company_id, client_id) values ('__A__', v_co, v_cl) returning id into v_inv;
  -- Insert 50 items
  for i in 1..50 loop
    insert into public.invoice_items (user_id, invoice_id, name, quantity, unit_price)
      values ('__A__', v_inv, 'item '||i, 1, 1000);
  end loop;
  -- 51st must fail
  begin
    insert into public.invoice_items (user_id, invoice_id, name, quantity, unit_price)
      values ('__A__', v_inv, 'overflow', 1, 1000);
    insert into results values (default,'R11_invoice_items_cap','FAIL','51st inserted');
  exception when others then
    insert into results values (default,'R11_invoice_items_cap','PASS','blocked at 51: '||sqlstate);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R12: Text length limit on client.notes
-- ============================================================================
do $$
begin
  perform pg_temp.as_user('__A__');
  begin
    insert into public.clients (user_id, name, notes) values ('__A__', 'Long notes', repeat('x', 2001));
    insert into results values (default,'R12_notes_length','FAIL','2001 chars accepted');
  exception when others then
    insert into results values (default,'R12_notes_length','PASS','blocked '||sqlstate);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R13: WhatsApp pattern enforcement
-- ============================================================================
do $$
begin
  perform pg_temp.as_user('__A__');
  begin
    insert into public.clients (user_id, name, whatsapp) values ('__A__', 'Bad WA', 'abc-123');
    insert into results values (default,'R13_whatsapp_pattern','FAIL','bad format accepted');
  exception when others then
    insert into results values (default,'R13_whatsapp_pattern','PASS','blocked '||sqlstate);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R14: Payment INSERT with status != 'pending' must fail
-- ============================================================================
do $$
begin
  perform pg_temp.as_user('__A__');
  begin
    insert into public.payments (user_id, amount, status) values ('__A__', 50000, 'verified');
    insert into results values (default,'R14_payment_insert_verified','FAIL','accepted');
  exception when others then
    insert into results values (default,'R14_payment_insert_verified','PASS','blocked '||sqlstate);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R15: Normal user UPDATE payment → denied
-- ============================================================================
do $$
declare v_pay uuid; v_rows int;
begin
  perform pg_temp.reset_role();
  insert into public.payments (user_id, amount) values ('__A__', 100000) returning id into v_pay;
  perform pg_temp.as_user('__A__');
  update public.payments set status = 'verified', verified_by='__A__', verified_at=now() where id = v_pay;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    insert into results values (default,'R15_user_update_payment','PASS','rows=0');
  else
    insert into results values (default,'R15_user_update_payment','FAIL','rows='||v_rows);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R16: Admin UPDATE payment → allowed
-- ============================================================================
do $$
declare v_pay uuid; v_rows int;
begin
  perform pg_temp.reset_role();
  select id into v_pay from public.payments where user_id = '__A__' limit 1;
  perform pg_temp.as_user('__ADMIN__');
  update public.payments set status = 'verified', verified_by='__ADMIN__', verified_at=now() where id = v_pay;
  get diagnostics v_rows = row_count;
  if v_rows = 1 then
    insert into results values (default,'R16_admin_update_payment','PASS','rows=1');
  else
    insert into results values (default,'R16_admin_update_payment','FAIL','rows='||v_rows);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R17: User changes own is_admin → blocked (both by revoke + trigger)
-- ============================================================================
do $$
declare v_rows int; v_still boolean;
begin
  perform pg_temp.as_user('__A__');
  begin
    update public.profiles set is_admin = true where id = '__A__';
    get diagnostics v_rows = row_count;
    -- read back
    select is_admin into v_still from public.profiles where id = '__A__';
    if v_still then
      insert into results values (default,'R17_self_promote_admin','FAIL','is_admin=true');
    else
      insert into results values (default,'R17_self_promote_admin','PASS','is_admin=false rows_claimed='||v_rows);
    end if;
  exception when others then
    insert into results values (default,'R17_self_promote_admin','PASS','blocked '||sqlstate||' '||SQLERRM);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R18: User INSERT into subscriptions → denied (no grant)
-- ============================================================================
do $$
begin
  perform pg_temp.as_user('__A__');
  begin
    insert into public.subscriptions (user_id, feature_key, starts_at, ends_at)
    values ('__A__', 'invoice', now(), now() + interval '1 year');
    insert into results values (default,'R18_user_write_subscription','FAIL','accepted');
  exception when others then
    insert into results values (default,'R18_user_write_subscription','PASS','blocked '||sqlstate);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- R19: Verify every public table has RLS on
-- ============================================================================
do $$
declare v_bad text;
begin
  select string_agg(relname, ',') into v_bad
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  if v_bad is null then
    insert into results values (default,'R19_all_rls_on','PASS','all public tables have RLS');
  else
    insert into results values (default,'R19_all_rls_on','FAIL','no-RLS tables: '||v_bad);
  end if;
end$$;

-- ============================================================================
-- Return results
-- ============================================================================
select name, status, detail from results order by seq;

rollback;  -- do NOT persist test data
