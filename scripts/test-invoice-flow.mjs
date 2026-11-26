#!/usr/bin/env node
/**
 * SQL test suite for migration 10. Rolls back all state at the end of each
 * test block via EXCEPTION labeled TEST_ROLLBACK_OK.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

for (const line of fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".env"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const REF = process.env.SUPABASE_PROJECT_REF;
const URL = `https://api.supabase.com/v1/projects/${REF}/database/query`;
const H = { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" };

async function sql(query) {
  const r = await fetch(URL, { method: "POST", headers: H, body: JSON.stringify({ query }) });
  return { ok: r.ok, status: r.status, text: await r.text() };
}

let pass = 0, fail = 0;
const results = [];
function assert(name, cond, detail = "") {
  if (cond) { pass++; results.push({ name, ok: true }); }
  else      { fail++; results.push({ name, ok: false, detail }); }
}

async function txTest(label, body) {
  return sql(`
    do $$
    declare
      v_user uuid;
      v_company uuid;
      v_client uuid;
      v_invoice uuid;
    begin
      select id into v_user from auth.users where email = 'rajihkharissuha120701@gmail.com' limit 1;
      select id into v_company from public.companies where user_id = v_user limit 1;
      select id into v_client  from public.clients   where user_id = v_user limit 1;
      -- Fresh draft
      insert into public.invoices (user_id, company_id, client_id, status, issue_date)
      values (v_user, v_company, v_client, 'draft', current_date)
      returning id into v_invoice;

      ${body}

      raise exception 'TEST_ROLLBACK_OK' using errcode = 'P0001';
    exception when sqlstate 'P0001' then
      if sqlerrm = 'TEST_ROLLBACK_OK' then return; end if;
      raise;
    end $$;
  `);
}

async function expectOk(name, body) {
  const r = await txTest(name, body);
  assert(name, r.ok, r.text.slice(0, 200));
}
async function expectFail(name, body, match) {
  const r = await txTest(name, body);
  const matched = !match || r.text.toLowerCase().includes(match.toLowerCase());
  assert(name, !r.ok && matched, `got: ${r.text.slice(0, 200)}`);
}

// 0 — schema
let r = await sql(`
  select
    (select count(*) from pg_proc where proname='save_invoice_draft') as has_save,
    (select count(*) from pg_proc where proname='preview_next_invoice_number') as has_preview
`);
const s = JSON.parse(r.text)[0];
assert("save_invoice_draft exists", s.has_save >= 1);
assert("preview_next_invoice_number exists", s.has_preview >= 1);

// 1 — Numbers are NOT allocated on INSERT (deferred to freeze).
await expectOk("1a new draft has number = null", `
  if (select number from public.invoices where id = v_invoice) is not null then
    raise exception 'new draft should have null number; got %',
      (select number from public.invoices where id = v_invoice);
  end if;
`);

// 2 — Counter is NOT consumed when a draft is created.
await expectOk("2a company.next_number unchanged after draft insert", `
  declare v_before int;
  begin
    select next_number into v_before from public.companies where id = v_company;
    insert into public.invoices (user_id, company_id, client_id, status, issue_date)
    values (v_user, v_company, v_client, 'draft', current_date);
    if (select next_number from public.companies where id = v_company) <> v_before then
      raise exception 'next_number should not advance; before=% after=%',
        v_before, (select next_number from public.companies where id = v_company);
    end if;
  end;
`);

// 3 — preview RPC shows next without consuming.
await expectOk("3a preview_next_invoice_number stable", `
  declare
    v_before int;
    v_preview jsonb;
  begin
    select next_number into v_before from public.companies where id = v_company;
    v_preview := public.preview_next_invoice_number(v_company);
    if (v_preview->>'next')::int <> v_before then
      raise exception 'preview next mismatch: expected % got %', v_before, v_preview->>'next';
    end if;
    -- Call twice; counter still stable
    v_preview := public.preview_next_invoice_number(v_company);
    if (select next_number from public.companies where id = v_company) <> v_before then
      raise exception 'counter advanced after preview';
    end if;
  end;
`);

// 4 — freeze_invoice_on_export assigns the number atomically on first share.
await expectOk("4a share on draft allocates number + marks sent", `
  declare v_before int;
  begin
    select next_number into v_before from public.companies where id = v_company;
    insert into public.invoice_exports (user_id, invoice_id, kind) values (v_user, v_invoice, 'share');
    if (select number from public.invoices where id = v_invoice) is null then
      raise exception 'number should be allocated';
    end if;
    if (select status from public.invoices where id = v_invoice) <> 'sent' then
      raise exception 'status should be sent';
    end if;
    if (select next_number from public.companies where id = v_company) <> v_before + 1 then
      raise exception 'counter should advance by 1';
    end if;
  end;
`);

// 5 — preview_final export does NOT consume number or change status.
await expectOk("5a preview_final leaves draft unchanged", `
  declare v_before int;
  begin
    select next_number into v_before from public.companies where id = v_company;
    insert into public.invoice_exports (user_id, invoice_id, kind) values (v_user, v_invoice, 'preview_final');
    if (select number from public.invoices where id = v_invoice) is not null then
      raise exception 'preview_final must not allocate number';
    end if;
    if (select status from public.invoices where id = v_invoice) <> 'draft' then
      raise exception 'preview_final must not change status';
    end if;
    -- freeze_invoice_on_export DOES set finalized_at for ANY export; that is
    -- historical behavior from migration 07 and we keep it.
  end;
`);

// 6 — Manual number on draft is kept; freeze doesn't overwrite it.
await expectOk("6a manual draft number preserved through freeze", `
  update public.invoices set number = 'MANUAL-9999' where id = v_invoice;
  insert into public.invoice_exports (user_id, invoice_id, kind) values (v_user, v_invoice, 'share');
  if (select number from public.invoices where id = v_invoice) <> 'MANUAL-9999' then
    raise exception 'manual number lost';
  end if;
`);

// 7 — save_invoice_draft atomic + total recomputed on server side.
await expectOk("7a save_invoice_draft with items recomputes totals", `
  declare
    v_res jsonb;
    v_payload jsonb;
  begin
    v_payload := jsonb_build_object(
      'notes', 'Terima kasih',
      'tax_enabled', true,
      'tax_rate', 11,
      'items', jsonb_build_array(
        jsonb_build_object('name','Konten IG reels',  'quantity', 2, 'unit_price', 1500000),
        jsonb_build_object('name','Instagram story',  'quantity', 1, 'unit_price',  500000)
      )
    );
    v_res := public.save_invoice_draft(v_invoice, v_payload);
    -- subtotal = 2*1_500_000 + 1*500_000 = 3_500_000
    if (v_res->>'subtotal')::bigint <> 3500000 then
      raise exception 'subtotal mismatch: %', v_res;
    end if;
    -- tax = floor(3_500_000 * 11 / 100) = 385_000
    if (v_res->>'tax_amount')::bigint <> 385000 then
      raise exception 'tax mismatch: %', v_res;
    end if;
    -- total = 3_885_000
    if (v_res->>'total')::bigint <> 3885000 then
      raise exception 'total mismatch: %', v_res;
    end if;
  end;
`);

// 8 — save_invoice_draft on finalized invoice rejected.
await expectFail("8a save_invoice_draft rejected on finalized invoice", `
  insert into public.invoice_exports (user_id, invoice_id, kind) values (v_user, v_invoice, 'share');
  -- now finalized_at is set
  perform public.save_invoice_draft(v_invoice, jsonb_build_object('notes', 'late edit'));
`, "finalized");

// 9 — unique number constraint still rejects duplicates
await expectFail("9a manual duplicate number rejected", `
  declare v_other uuid;
  begin
    insert into public.invoices (user_id, company_id, client_id, status, issue_date, number)
    values (v_user, v_company, v_client, 'draft', current_date, 'DUP-0001')
    returning id into v_other;
    insert into public.invoices (user_id, company_id, client_id, status, issue_date, number)
    values (v_user, v_company, v_client, 'draft', current_date, 'DUP-0001');
  end;
`, "duplicate");

console.log("\n=== INVOICE FLOW TEST RESULTS ===\n");
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}` + (r.detail ? `\n    ${r.detail}` : ""));
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
