#!/usr/bin/env node
/**
 * Seeds a DEV test user with 1 company, 5 clients and ~12 invoices across
 * various statuses and dates. Runs against the project pointed at by
 * SUPABASE_PROJECT_REF (from .env) using the Management API SQL endpoint.
 *
 * Usage:
 *   source .env   # load SUPABASE_ACCESS_TOKEN + SUPABASE_PROJECT_REF
 *   node scripts/seed-dev.mjs
 *
 * Targets the existing test account (see TEST_EMAIL below). Does NOT touch
 * other users' data. Idempotent — safe to re-run (it clears this user's
 * invoices and clients first).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lightweight .env loader (we don't want to pull a dep just for this).
function loadDotEnv() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    if (!process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadDotEnv();

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const REF = process.env.SUPABASE_PROJECT_REF;
const TEST_EMAIL = "rajihkharissuha120701@gmail.com";

if (!TOKEN || !REF) {
  console.error("Missing SUPABASE_ACCESS_TOKEN or SUPABASE_PROJECT_REF in .env");
  process.exit(1);
}

async function sql(query, label) {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${REF}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    },
  );
  const body = await res.text();
  if (!res.ok) {
    console.error(`FAIL ${label}:`, res.status, body);
    throw new Error(`SQL failed: ${label}`);
  }
  return body ? JSON.parse(body) : null;
}

const script = `
do $$
declare
  v_user uuid;
  v_company uuid;
  v_client_1 uuid; v_client_2 uuid; v_client_3 uuid; v_client_4 uuid; v_client_5 uuid;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select id into v_user from auth.users where email = '${TEST_EMAIL}' limit 1;
  if v_user is null then
    raise exception 'Test user ${TEST_EMAIL} not found — register first.';
  end if;

  -- Clear prior seed data (safe to re-run)
  delete from public.invoice_items where user_id = v_user;
  delete from public.invoices where user_id = v_user;
  delete from public.clients where user_id = v_user;
  delete from public.companies where user_id = v_user;

  -- 1 company
  insert into public.companies (user_id, name, address, bank_account, invoice_prefix, next_number)
  values (v_user, 'Rajih Studio', 'Jl. Dago 42, Bandung', 'BCA 456-889-7012 a.n. Rajih', 'INV', 1)
  returning id into v_company;

  -- 5 clients (one insert per row because RETURNING INTO wants a single row)
  insert into public.clients (user_id, name, whatsapp, notes)
    values (v_user, 'Dandy Pratama', '+6281234567890', 'Owner Toko Kopi Lentera')
    returning id into v_client_1;
  insert into public.clients (user_id, name, whatsapp, notes)
    values (v_user, 'Ayu Setyawati', '+6287812345678', 'IG manager, bayar tepat waktu')
    returning id into v_client_2;
  insert into public.clients (user_id, name, whatsapp, notes)
    values (v_user, 'PT Lensa Kreatif', '+628112233445', 'Pembayaran via corporate transfer')
    returning id into v_client_3;
  insert into public.clients (user_id, name, whatsapp, notes)
    values (v_user, 'Rania Hadi', '+6285111222333', null)
    returning id into v_client_4;
  insert into public.clients (user_id, name, whatsapp, notes)
    values (v_user, 'Toko Bunga Melati', '+6281399887766', 'Vendor kecil, suka minta DP')
    returning id into v_client_5;

  -- 12 invoices mixing draft/sent/paid + varied dates. We can't INSERT 'paid'
  -- rows directly because of the paid_at consistency CHECK + the forward-only
  -- status trigger (draft -> paid is rejected). So for paid rows we insert as
  -- 'draft', then promote via two legal transitions, giving paid_at a realistic
  -- past date.
  insert into public.invoices
    (user_id, company_id, client_id, number, status, issue_date, due_date, subtotal, total)
  values
    (v_user, v_company, v_client_1, 'INV-1041', 'draft', v_today - 32, v_today - 25, 2800000, 2800000),
    (v_user, v_company, v_client_2, 'INV-1042', 'draft', v_today - 28, v_today - 21, 1500000, 1500000),
    (v_user, v_company, v_client_3, 'INV-1043', 'draft', v_today - 12, v_today - 5,  4500000, 4500000),
    (v_user, v_company, v_client_1, 'INV-1044', 'draft', v_today - 8,  v_today - 1,  1200000, 1200000),
    (v_user, v_company, v_client_5, 'INV-1045', 'draft', v_today - 3,  v_today + 4,   900000,  900000),
    (v_user, v_company, v_client_2, 'INV-1046', 'draft', v_today - 2,  v_today + 5,  2200000, 2200000),
    (v_user, v_company, v_client_4, 'INV-1047', 'draft', v_today - 1,  v_today + 10, 3500000, 3500000),
    (v_user, v_company, v_client_3, 'INV-1048', 'draft', v_today,      v_today + 14, 6400000, 6400000),
    (v_user, v_company, v_client_5, 'INV-1049', 'draft', v_today - 20, v_today - 6,   800000,  800000),
    (v_user, v_company, v_client_4, 'INV-1050', 'draft', v_today - 15, v_today - 2,  1750000, 1750000),
    (v_user, v_company, v_client_1, 'INV-1051', 'draft', v_today,      null,         1500000, 1500000),
    (v_user, v_company, v_client_2, 'INV-1052', 'draft', v_today,      v_today + 30, 2800000, 2800000);

  -- Promote 8 to 'sent' (all except the two drafts INV-1051, INV-1052).
  update public.invoices set status = 'sent'
   where user_id = v_user and number in
     ('INV-1041','INV-1042','INV-1043','INV-1044','INV-1045','INV-1046','INV-1047','INV-1048','INV-1049','INV-1050');

  -- Then mark 5 as paid (past-month 2 with past paid_at; current-month 3 with current paid_at).
  update public.invoices set status = 'paid', paid_at = (v_today - 24)::timestamptz where user_id = v_user and number = 'INV-1041';
  update public.invoices set status = 'paid', paid_at = (v_today - 20)::timestamptz where user_id = v_user and number = 'INV-1042';
  update public.invoices set status = 'paid', paid_at = (v_today - 4)::timestamptz  where user_id = v_user and number = 'INV-1043';
  update public.invoices set status = 'paid', paid_at = (v_today - 1)::timestamptz  where user_id = v_user and number = 'INV-1044';
  update public.invoices set status = 'paid', paid_at = (v_today)::timestamptz      where user_id = v_user and number = 'INV-1045';

  -- A few invoice_items so detail pages have something later
  insert into public.invoice_items (user_id, invoice_id, position, name, quantity, unit_price)
  select v_user, i.id, 0, 'Jasa desain Instagram feed (3 varian)', 1, i.total
  from public.invoices i where i.user_id = v_user;

  -- Record exports for a few so get_invoice_quota() returns a realistic used count
  insert into public.invoice_exports (user_id, invoice_id, kind, created_at)
  select v_user, i.id, 'share'::public.export_kind,
         (date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta') + interval '3 days'
  from public.invoices i
  where i.user_id = v_user and i.status in ('sent', 'paid')
    and i.issue_date >= date_trunc('month', v_today);

  raise notice 'Seed complete for %', v_user;
end $$;
`;

console.log(`Seeding project ${REF}, user ${TEST_EMAIL}…`);
await sql(script, "seed");
console.log("✓ Done. Open /dashboard to see the data.");
