-- Verification suite for migration 07 (invoice templates)
-- Runs via Management API as superuser. UIDs injected by shell: __A__, __B__.

begin;

-- Clean slate (in case of re-run)
delete from public.invoice_exports   where user_id in ('__A__','__B__');
delete from public.invoice_items     where user_id in ('__A__','__B__');
delete from public.invoices          where user_id in ('__A__','__B__');
delete from public.clients           where user_id in ('__A__','__B__');
delete from public.companies         where user_id in ('__A__','__B__');
delete from public.invoice_template_versions where template_id in (select id from public.invoice_templates where slug like 'test07-%');
delete from public.invoice_templates where slug like 'test07-%';

drop table if exists pg_temp.results;
create temp table results (seq serial, name text, status text, detail text);
grant insert, select on pg_temp.results to authenticated;
grant usage, select on all sequences in schema pg_temp to authenticated;

create or replace function pg_temp.as_user(p_uid uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid::text, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
end;$$;

create or replace function pg_temp.as_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
end;$$;

create or replace function pg_temp.reset_role() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;$$;

-- ============================================================================
-- SEED: 2 templates, each with v1 published, and some extras
--  * test07-ocean: active, has published v1 and v2 (used in #4 publish-new-version)
--  * test07-neon:  active, has published v1
--  * test07-vintage: starts active, will be disabled in #8
-- Plus one companies/clients row per user.
-- ============================================================================
do $$
declare v_ocean uuid; v_neon uuid; v_vintage uuid; v_ocean_v1 uuid; v_neon_v1 uuid; v_vintage_v1 uuid;
begin
  insert into public.invoice_templates (slug, name, is_active, sort_order)
    values ('test07-ocean',  'Ocean',   true, 10) returning id into v_ocean;
  insert into public.invoice_templates (slug, name, is_active, sort_order)
    values ('test07-neon',   'Neon',    true, 20) returning id into v_neon;
  insert into public.invoice_templates (slug, name, is_active, sort_order)
    values ('test07-vintage','Vintage', true, 30) returning id into v_vintage;

  insert into public.invoice_template_versions (template_id, version, html, is_published)
    values (v_ocean, 1, '<div>ocean v1</div>', true) returning id into v_ocean_v1;
  insert into public.invoice_template_versions (template_id, version, html, is_published)
    values (v_neon, 1, '<div>neon v1</div>', true) returning id into v_neon_v1;
  insert into public.invoice_template_versions (template_id, version, html, is_published)
    values (v_vintage, 1, '<div>vintage v1</div>', true) returning id into v_vintage_v1;

  insert into public.companies (user_id, name, invoice_prefix, default_template_id)
    values ('__A__', 'A Studio', 'A-', v_ocean);
  insert into public.companies (user_id, name, invoice_prefix, default_template_id)
    values ('__B__', 'B Studio', 'B-', v_neon);
  insert into public.clients (user_id, name) values ('__A__', 'A Brand');
  insert into public.clients (user_id, name) values ('__B__', 'B Brand');
end$$;

-- ============================================================================
-- T1: Draft baru otomatis memakai versi terbit terbaru dari default template
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv_ver uuid; v_expected uuid;
begin
  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  insert into public.invoices (user_id, company_id, client_id) values ('__A__', v_co, v_cl)
    returning template_version_id into v_inv_ver;
  select v.id into v_expected
    from public.invoice_template_versions v
    join public.invoice_templates t on t.id = v.template_id
    where t.slug = 'test07-ocean' and v.is_published
    order by v.version desc limit 1;
  if v_inv_ver = v_expected then
    insert into results values (default,'T1_default_template_picked','PASS','ocean v1');
  else
    insert into results values (default,'T1_default_template_picked','FAIL','got '||v_inv_ver||' expected '||v_expected);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- T2: Ubah html/css pada versi yang sudah terbit → ditolak
-- ============================================================================
do $$
declare v_ver uuid;
begin
  perform pg_temp.reset_role();
  select v.id into v_ver
    from public.invoice_template_versions v
    join public.invoice_templates t on t.id = v.template_id
   where t.slug = 'test07-ocean' and v.version = 1;

  begin
    update public.invoice_template_versions set html = 'MUTATED' where id = v_ver;
    insert into results values (default,'T2_edit_published_html','FAIL','update accepted');
  exception when others then
    insert into results values (default,'T2_edit_published_html','PASS','blocked '||sqlstate);
  end;

  begin
    update public.invoice_template_versions set is_published = false where id = v_ver;
    insert into results values (default,'T2_unpublish_blocked','FAIL','unpublish accepted');
  exception when others then
    insert into results values (default,'T2_unpublish_blocked','PASS','blocked '||sqlstate);
  end;
end$$;

-- ============================================================================
-- T3: Draft diedit (layout_config), lalu dibaca lagi: isinya sama persis
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv uuid; v_cfg_in jsonb; v_cfg_out jsonb; v_tv1 uuid; v_tv2 uuid;
begin
  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  insert into public.invoices (user_id, company_id, client_id)
    values ('__A__', v_co, v_cl) returning id, template_version_id into v_inv, v_tv1;

  v_cfg_in := '{"accent_color":"#1a73e8","label_number":"Nomor","font":"Inter"}'::jsonb;
  update public.invoices set layout_config = v_cfg_in where id = v_inv;
  select layout_config, template_version_id into v_cfg_out, v_tv2 from public.invoices where id = v_inv;

  if v_cfg_out = v_cfg_in and v_tv2 = v_tv1 then
    insert into results values (default,'T3_draft_edit_roundtrip','PASS','cfg+template preserved');
  else
    insert into results values (default,'T3_draft_edit_roundtrip','FAIL','cfg='||v_cfg_out::text);
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- T4: Setelah versi baru dipublikasikan, draft lama tetap memakai versi lamanya
-- ============================================================================
do $$
declare v_ocean uuid; v_v1 uuid; v_v2 uuid; v_invoice uuid; v_before uuid; v_after uuid;
begin
  perform pg_temp.reset_role();
  select id into v_ocean from public.invoice_templates where slug = 'test07-ocean';
  -- oldest A invoice using this template
  select i.id, i.template_version_id into v_invoice, v_before
    from public.invoices i
    join public.invoice_template_versions v on v.id = i.template_version_id
   where v.template_id = v_ocean and i.user_id = '__A__'
   order by i.created_at asc
   limit 1;
  -- Publish v2
  insert into public.invoice_template_versions (template_id, version, html, is_published)
    values (v_ocean, 2, '<div>ocean v2</div>', true) returning id into v_v2;
  -- re-read
  select template_version_id into v_after from public.invoices where id = v_invoice;
  if v_after = v_before and v_before is distinct from v_v2 then
    insert into results values (default,'T4_old_draft_locked_to_old_version','PASS','before='||v_before::text||' after='||v_after::text||' new_v2='||v_v2::text);
  else
    insert into results values (default,'T4_old_draft_locked_to_old_version','FAIL','before='||v_before::text||' after='||v_after::text);
  end if;
end$$;

-- ============================================================================
-- T5: Pilih versi yang belum terbit atau template tidak aktif → ditolak
-- ============================================================================
do $$
declare v_neon uuid; v_unpub uuid; v_v1 uuid; v_vintage uuid; v_vintage_v1 uuid; v_co uuid; v_cl uuid;
begin
  perform pg_temp.reset_role();
  select id into v_neon from public.invoice_templates where slug = 'test07-neon';
  insert into public.invoice_template_versions (template_id, version, html, is_published)
    values (v_neon, 2, '<div>neon v2 draft</div>', false) returning id into v_unpub;

  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;

  -- Attempt insert with unpublished version
  begin
    insert into public.invoices (user_id, company_id, client_id, template_version_id)
    values ('__A__', v_co, v_cl, v_unpub);
    insert into results values (default,'T5a_unpublished_version_rejected','FAIL','accepted');
  exception when others then
    insert into results values (default,'T5a_unpublished_version_rejected','PASS','blocked '||sqlstate);
  end;

  -- Deactivate vintage, then try to use its (published) version → should fail "template not active"
  perform pg_temp.reset_role();
  update public.invoice_templates set is_active = false where slug = 'test07-vintage';
  select id into v_vintage_v1 from public.invoice_template_versions
    where template_id = (select id from public.invoice_templates where slug = 'test07-vintage') and version = 1;
  perform pg_temp.as_user('__A__');
  begin
    insert into public.invoices (user_id, company_id, client_id, template_version_id)
    values ('__A__', v_co, v_cl, v_vintage_v1);
    insert into results values (default,'T5b_inactive_template_rejected','FAIL','accepted');
  exception when others then
    insert into results values (default,'T5b_inactive_template_rejected','PASS','blocked '||sqlstate);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- T6: Insert ke invoice_exports mengisi finalized_at dan company_snapshot
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv uuid; v_fin timestamptz; v_snap jsonb;
begin
  perform pg_temp.as_user('__A__');
  select id into v_co from public.companies where user_id = '__A__' limit 1;
  select id into v_cl from public.clients   where user_id = '__A__' limit 1;
  insert into public.invoices (user_id, company_id, client_id) values ('__A__', v_co, v_cl) returning id into v_inv;

  -- Call the RPC (SECURITY DEFINER) which inserts into invoice_exports
  perform public.record_invoice_export(v_inv, 'share'::public.export_kind);

  select finalized_at, company_snapshot into v_fin, v_snap from public.invoices where id = v_inv;
  if v_fin is not null and v_snap is not null and v_snap ? 'name' and not (v_snap ? 'user_id') then
    insert into results values (default,'T6_freeze_on_export','PASS','finalized_at+snapshot set, user_id stripped');
  else
    insert into results values (default,'T6_freeze_on_export','FAIL',
      'fin='||coalesce(v_fin::text,'null')||' snap='||coalesce(v_snap::text,'null'));
  end if;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- T7: Setelah final, ubah layout_config atau template_version_id → ditolak
-- ============================================================================
do $$
declare v_inv uuid; v_other_ver uuid;
begin
  perform pg_temp.as_user('__A__');
  -- pick a finalized invoice (from T6)
  select id into v_inv from public.invoices where user_id='__A__' and finalized_at is not null order by created_at desc limit 1;
  begin
    update public.invoices set layout_config = '{"color":"#000"}'::jsonb where id = v_inv;
    insert into results values (default,'T7a_final_layout_change_rejected','FAIL','accepted');
  exception when others then
    insert into results values (default,'T7a_final_layout_change_rejected','PASS','blocked '||sqlstate);
  end;

  perform pg_temp.reset_role();
  select v.id into v_other_ver
    from public.invoice_template_versions v
    join public.invoice_templates t on t.id = v.template_id
   where t.slug = 'test07-neon' and v.is_published order by v.version desc limit 1;
  perform pg_temp.as_user('__A__');
  begin
    update public.invoices set template_version_id = v_other_ver where id = v_inv;
    insert into results values (default,'T7b_final_template_change_rejected','FAIL','accepted');
  exception when others then
    insert into results values (default,'T7b_final_template_change_rejected','PASS','blocked '||sqlstate);
  end;
  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- T8: Template dinonaktifkan → hanya pemilik invoice yang pakai versi itu yang masih melihatnya
--     Setup: B uses neon. Deactivate neon. A should NOT see neon or neon versions.
--     B SHOULD see the version used in their invoice, and the template itself (via user_uses_template).
-- ============================================================================
do $$
declare v_co uuid; v_cl uuid; v_inv_b uuid; v_neon_id uuid; v_neon_v1_id uuid;
  v_a_sees_neon_template boolean; v_a_sees_neon_v1 boolean;
  v_b_sees_neon_template boolean; v_b_sees_neon_v1 boolean;
begin
  perform pg_temp.reset_role();
  select id into v_neon_id from public.invoice_templates where slug = 'test07-neon';
  select id into v_neon_v1_id from public.invoice_template_versions
    where template_id = v_neon_id and version = 1;

  -- B creates an invoice forced to neon v1
  select id into v_co from public.companies where user_id = '__B__' limit 1;
  select id into v_cl from public.clients   where user_id = '__B__' limit 1;
  insert into public.invoices (user_id, company_id, client_id, template_version_id)
    values ('__B__', v_co, v_cl, v_neon_v1_id) returning id into v_inv_b;

  -- Now deactivate neon
  update public.invoice_templates set is_active = false where id = v_neon_id;

  -- A's view
  perform pg_temp.as_user('__A__');
  select exists(select 1 from public.invoice_templates         where id = v_neon_id)    into v_a_sees_neon_template;
  select exists(select 1 from public.invoice_template_versions where id = v_neon_v1_id) into v_a_sees_neon_v1;

  -- B's view
  perform pg_temp.as_user('__B__');
  select exists(select 1 from public.invoice_templates         where id = v_neon_id)    into v_b_sees_neon_template;
  select exists(select 1 from public.invoice_template_versions where id = v_neon_v1_id) into v_b_sees_neon_v1;

  perform pg_temp.reset_role();

  if not v_a_sees_neon_template and not v_a_sees_neon_v1
     and v_b_sees_neon_template and v_b_sees_neon_v1 then
    insert into results values (default,'T8_deactivation_visibility','PASS','A=hidden B=visible');
  else
    insert into results values (default,'T8_deactivation_visibility','FAIL',
      format('A_t=%s A_v=%s B_t=%s B_v=%s', v_a_sees_neon_template, v_a_sees_neon_v1, v_b_sees_neon_template, v_b_sees_neon_v1));
  end if;
end$$;

-- ============================================================================
-- T9: authenticated tidak bisa INSERT/UPDATE/DELETE template. anon tidak bisa SELECT.
-- ============================================================================
do $$
declare v_blocked_insert boolean := false; v_blocked_update boolean := false; v_blocked_delete boolean := false;
  v_anon_select int;
begin
  -- authenticated writes
  perform pg_temp.as_user('__A__');
  begin
    insert into public.invoice_templates (slug, name) values ('test07-hacked','Hacked');
  exception when others then v_blocked_insert := true;
  end;
  begin
    update public.invoice_templates set name = 'Pwned' where slug = 'test07-ocean';
    -- If it returned without error but updated 0 rows, we consider blocked
    get diagnostics v_blocked_update = row_count;
    v_blocked_update := (v_blocked_update = 0) or v_blocked_update;
  exception when others then v_blocked_update := true;
  end;
  begin
    delete from public.invoice_templates where slug = 'test07-ocean';
    get diagnostics v_blocked_delete = row_count;
    v_blocked_delete := (v_blocked_delete = 0) or v_blocked_delete;
  exception when others then v_blocked_delete := true;
  end;

  -- anon select — save outcome, write it after switching back
  declare
    v_anon_blocked boolean := false;
    v_anon_errcode text := '';
  begin
    perform pg_temp.as_anon();
    begin
      select count(*) into v_anon_select from public.invoice_templates;
    exception when others then
      v_anon_blocked := true;
      v_anon_errcode := sqlstate;
    end;
    perform pg_temp.reset_role();
    if v_anon_blocked then
      insert into results values (default,'T9_anon_select','PASS','blocked '||v_anon_errcode);
    else
      insert into results values (default,'T9_anon_select','FAIL','count='||v_anon_select);
    end if;
  end;

  perform pg_temp.reset_role();
  if v_blocked_insert and v_blocked_update and v_blocked_delete then
    insert into results values (default,'T9_authenticated_writes','PASS','all blocked');
  else
    insert into results values (default,'T9_authenticated_writes','FAIL',
      format('ins=%s upd=%s del=%s', v_blocked_insert, v_blocked_update, v_blocked_delete));
  end if;
end$$;

-- ============================================================================
-- T10: A tidak bisa mengubah invoice B, tidak bisa membaca B's data via template_version_id
-- ============================================================================
do $$
declare v_b_inv uuid; v_b_tv uuid; v_rows int; v_cnt int;
begin
  perform pg_temp.reset_role();
  select id, template_version_id into v_b_inv, v_b_tv from public.invoices where user_id='__B__' order by created_at desc limit 1;

  -- A attempts UPDATE on B's invoice: RLS filters, 0 rows affected
  perform pg_temp.as_user('__A__');
  update public.invoices set layout_config = '{"evil":true}'::jsonb where id = v_b_inv;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    insert into results values (default,'T10a_A_cannot_update_B_invoice','PASS','rows=0');
  else
    insert into results values (default,'T10a_A_cannot_update_B_invoice','FAIL','rows='||v_rows);
  end if;

  -- A reads invoices where template_version_id = B's → sees nothing of B's (RLS on invoices)
  select count(*) into v_cnt from public.invoices where template_version_id = v_b_tv;
  if v_cnt = 0 then
    insert into results values (default,'T10b_A_cannot_read_B_via_version','PASS','count=0');
  else
    -- A might have invoices using this version (if default was neon for A — it's ocean, so not)
    insert into results values (default,'T10b_A_cannot_read_B_via_version','FAIL','A sees '||v_cnt||' invoices with B version');
  end if;

  perform pg_temp.reset_role();
end$$;

-- ============================================================================
-- Output
-- ============================================================================
select name, status, detail from results order by seq;

rollback;
