#!/usr/bin/env node
/**
 * SQL test suite for migration 09.
 *
 * Runs against the project pointed at by SUPABASE_PROJECT_REF, using the
 * Management API SQL endpoint. Each test block runs in its own transaction
 * that is ROLLED BACK at the end — so the test data never persists.
 *
 * Invoke: `node scripts/test-status-redesign.mjs`
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

for (const line of fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const REF = process.env.SUPABASE_PROJECT_REF;
const URL = `https://api.supabase.com/v1/projects/${REF}/database/query`;
const H = { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" };

async function sql(query) {
  const r = await fetch(URL, { method: "POST", headers: H, body: JSON.stringify({ query }) });
  const text = await r.text();
  return { ok: r.ok, status: r.status, text };
}

let pass = 0, fail = 0;
const results = [];

function assert(name, cond, detail = "") {
  if (cond) { pass++; results.push({ name, ok: true }); }
  else      { fail++; results.push({ name, ok: false, detail }); }
}

// -----------------------------------------------------------------------------
// 0 — Schema sanity
// -----------------------------------------------------------------------------
let r = await sql(`
  select
    (select count(*) from information_schema.columns where table_schema='public' and table_name='invoices' and column_name='paid_amount') as has_paid_amount,
    (select count(*) from information_schema.columns where table_schema='public' and table_name='invoices' and column_name='paid_at')      as has_paid_at,
    (select count(*) from information_schema.columns where table_schema='public' and table_name='invoices' and column_name='status_changed_at') as has_status_changed_at,
    (select count(*) from information_schema.tables where table_schema='public' and table_name='payments') as has_old_payments,
    (select count(*) from information_schema.tables where table_schema='public' and table_name='subscription_payments') as has_new_payments,
    (select count(*) from information_schema.tables where table_schema='public' and table_name='invoice_payments') as has_invoice_payments
`);
const sch = JSON.parse(r.text)[0];
assert("paid_amount dropped",            sch.has_paid_amount === 0);
assert("paid_at added",                  sch.has_paid_at === 1);
assert("status_changed_at added",        sch.has_status_changed_at === 1);
assert("old payments table gone",        sch.has_old_payments === 0);
assert("subscription_payments exists",   sch.has_new_payments === 1);
assert("no invoice_payments table",      sch.has_invoice_payments === 0);

// -----------------------------------------------------------------------------
// Helper to build a throwaway invoice inside a transaction. Rolls back at end.
// Returns {label, ok, detail}.
// -----------------------------------------------------------------------------
async function txTest(label, body) {
  const q = `
    do $$
    declare
      v_user uuid;
      v_company uuid;
      v_client uuid;
      v_invoice uuid;
    begin
      -- Use the dev test user (rajih)
      select id into v_user from auth.users where email = 'rajihkharissuha120701@gmail.com' limit 1;
      if v_user is null then raise exception 'test user not found'; end if;

      -- Find or create a company
      select id into v_company from public.companies where user_id = v_user limit 1;
      if v_company is null then
        insert into public.companies (user_id, name) values (v_user, 'Test Co') returning id into v_company;
      end if;

      -- Find or create a client
      select id into v_client from public.clients where user_id = v_user limit 1;
      if v_client is null then
        insert into public.clients (user_id, name, whatsapp) values (v_user, 'Test Client', '+6281234567890') returning id into v_client;
      end if;

      -- Create throwaway invoice (draft)
      insert into public.invoices (user_id, company_id, client_id, status, issue_date, due_date, total)
      values (v_user, v_company, v_client, 'draft', current_date, current_date + 7, 100000)
      returning id into v_invoice;

      ${body}

      -- Always roll back
      raise exception 'TEST_ROLLBACK_OK' using errcode = 'P0001';
    exception when sqlstate 'P0001' then
      if sqlerrm = 'TEST_ROLLBACK_OK' then return; end if;
      raise;  -- real error
    end $$;
  `;
  const res = await sql(q);
  return res;
}

async function txExpectOk(name, body) {
  const res = await txTest(name, body);
  assert(name, res.ok, res.text.slice(0, 200));
}

async function txExpectFail(name, body, matchMsg) {
  const res = await txTest(name, body);
  const isDbError = !res.ok || res.text.toLowerCase().includes("error");
  const matched = !matchMsg || res.text.toLowerCase().includes(matchMsg.toLowerCase());
  assert(name, isDbError && matched, `expected failure matching "${matchMsg}", got: ${res.text.slice(0,200)}`);
}

// -----------------------------------------------------------------------------
// 1 — draft → sent → paid, paid_at set
// -----------------------------------------------------------------------------
await txExpectOk("1a draft → sent → paid, paid_at populated", `
  update public.invoices set status = 'sent' where id = v_invoice;
  update public.invoices set status = 'paid' where id = v_invoice;
  if (select paid_at from public.invoices where id = v_invoice) is null then
    raise exception 'paid_at should be set';
  end if;
`);

await txExpectOk("1b paid → sent clears paid_at", `
  update public.invoices set status = 'sent' where id = v_invoice;
  update public.invoices set status = 'paid' where id = v_invoice;
  update public.invoices set status = 'sent' where id = v_invoice;
  if (select paid_at from public.invoices where id = v_invoice) is not null then
    raise exception 'paid_at should be null after paid -> sent';
  end if;
`);

// -----------------------------------------------------------------------------
// 2 — invalid transitions
// -----------------------------------------------------------------------------
await txExpectFail("2a draft → paid rejected", `
  update public.invoices set status = 'paid' where id = v_invoice;
`, "invalid invoice status transition");

await txExpectFail("2b paid_at in future rejected", `
  update public.invoices set status = 'sent' where id = v_invoice;
  update public.invoices set status = 'paid', paid_at = now() + interval '1 day' where id = v_invoice;
`, "future");

await txExpectFail("2c sent → draft rejected", `
  update public.invoices set status = 'sent' where id = v_invoice;
  update public.invoices set status = 'draft' where id = v_invoice;
`, "invalid invoice status transition");

// -----------------------------------------------------------------------------
// 3 — export triggers sent promotion
// -----------------------------------------------------------------------------
await txExpectOk("3a export 'share' on draft → promotes to sent", `
  insert into public.invoice_exports (user_id, invoice_id, kind) values (v_user, v_invoice, 'share');
  if (select status from public.invoices where id = v_invoice) <> 'sent' then
    raise exception 'draft should have become sent; got %', (select status from public.invoices where id = v_invoice);
  end if;
`);

await txExpectOk("3b export 'preview_final' does NOT change status", `
  insert into public.invoice_exports (user_id, invoice_id, kind) values (v_user, v_invoice, 'preview_final');
  if (select status from public.invoices where id = v_invoice) <> 'draft' then
    raise exception 'draft should stay draft after preview_final; got %', (select status from public.invoices where id = v_invoice);
  end if;
`);

// -----------------------------------------------------------------------------
// 4 — finalized invoice can still toggle paid/sent but not regress
// -----------------------------------------------------------------------------
await txExpectOk("4a finalized invoice: sent → paid → sent all succeed", `
  insert into public.invoice_exports (user_id, invoice_id, kind) values (v_user, v_invoice, 'share');
  -- status is now 'sent', finalized_at set
  if (select finalized_at from public.invoices where id = v_invoice) is null then
    raise exception 'should be finalized';
  end if;
  update public.invoices set status = 'paid' where id = v_invoice;
  update public.invoices set status = 'sent' where id = v_invoice;
`);

// -----------------------------------------------------------------------------
// 5 — paid_at consistency check
// -----------------------------------------------------------------------------
await txExpectFail("5a paid_at on non-paid rejected by constraint", `
  update public.invoices set paid_at = now() where id = v_invoice;
`, "paid_at");

// -----------------------------------------------------------------------------
// Summary
// -----------------------------------------------------------------------------
console.log("\n=== SQL TEST RESULTS ===\n");
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}` + (r.detail ? `\n    ${r.detail}` : ""));
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
