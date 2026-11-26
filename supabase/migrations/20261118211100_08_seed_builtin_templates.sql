-- Migration 08: Seed 10 corporate-grade invoice templates.
--
-- Design brief: freelance → corporate billing. Every template is restrained,
-- grid-first, ONE accent used in exactly one role (grand total), no gradients,
-- no neon, no pastels. Typography is paired deliberately (display + text).
--
-- All templates share a single Mustache HTML body (v_html) and the data
-- contract documented in TEMPLATE_CONTRACT.md. The shared variables are:
--   {{company.*}}, {{client.*}}, {{invoice.*}},
--   {{#items}} {{qty_formatted}} {{unit_price_formatted}} {{discount_value_formatted}}
--             {{has_item_discount}} {{line_total_formatted}} {{platform}} {{/items}},
--   {{summary.subtotal_formatted}} {{summary.discount_amount_formatted}}
--   {{summary.tax_amount_formatted}} {{summary.total_formatted}}
--   {{summary.dp_amount_formatted}} {{summary.dp_remainder_formatted}}
--   {{summary.has_discount}} {{summary.has_tax}} {{summary.has_dp}},
--   {{config.*}} (labels, show_qris).
--
-- The placeholder 'simple' row inserted by migration 07 is removed; no invoice
-- references it yet because the database is empty prior to this migration.

begin;

-- Storage bucket for template thumbnails (public-read, writes via service_role).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('template-thumbnails', 'template-thumbnails', true, 512000,
        array['image/svg+xml','image/png','image/jpeg','image/webp']::text[])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "template_thumbnails_public_read" on storage.objects;
create policy "template_thumbnails_public_read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'template-thumbnails');

-- Deactivate migration 07's placeholder and any legacy slugs from earlier drafts.
-- We DEACTIVATE instead of DELETE so existing invoices that reference the old
-- template versions continue to render. The picker filters on is_active.
-- 'boutique' and 'compact' are kept active because the new seed updates them
-- in place. The remaining slugs are hidden from the picker.
update public.invoice_templates
   set is_active = false,
       sort_order = sort_order + 10000
 where slug in (
   'simple','classic','modern','elegant','agency','playful','dark','creator','corporate','minimal','professional'
 );

-- Best-effort cleanup for rows that are NOT referenced by any invoice yet.
delete from public.invoice_templates t
 where t.slug in ('simple','classic','modern','elegant','agency','playful','dark','creator','corporate','minimal','professional')
   and not exists (
     select 1
       from public.invoice_template_versions v
       join public.invoices i on i.template_version_id = v.id
      where v.template_id = t.id
   );

do $seed$
declare
  v_html constant text := $HTML$<article class="iv">
  <header class="iv-title-row">
    <h1 class="iv-title">{{config.label_title}}</h1>
    <span class="iv-title-number">{{invoice.number}}</span>
  </header>

  <section class="iv-header">
    <div class="iv-card iv-brand">
      {{#company.logo_path}}<div class="iv-logo-wrap"><img src="{{company.logo_path}}" alt=""></div>{{/company.logo_path}}
      <div class="iv-brand-name">{{company.name}}</div>
      {{#company.npwp}}<div class="iv-brand-sub">NPWP {{company.npwp}}</div>{{/company.npwp}}
      {{#company.address}}<div class="iv-brand-sub">{{company.address}}</div>{{/company.address}}
    </div>
    <div class="iv-card iv-payable">
      <div class="iv-kicker">{{config.label_payable_to}}</div>
      {{#company.bank_account}}<div class="iv-payable-line">{{company.bank_account}}</div>{{/company.bank_account}}
      {{^company.bank_account}}<div class="iv-payable-line iv-muted">Belum diisi di profil bisnis</div>{{/company.bank_account}}
    </div>
  </section>

  <section class="iv-meta">
    <div class="iv-meta-cell">
      <span class="iv-kicker">{{config.label_billed_to}}</span>
      <span class="iv-meta-value">{{client.name}}</span>
      {{#client.whatsapp}}<span class="iv-meta-sub">{{client.whatsapp}}</span>{{/client.whatsapp}}
    </div>
    <div class="iv-meta-cell">
      <span class="iv-kicker">{{config.label_issue}}</span>
      <span class="iv-meta-value">{{invoice.issue_date_id}}</span>
    </div>
    <div class="iv-meta-cell">
      <span class="iv-kicker">{{config.label_number}}</span>
      <span class="iv-meta-value iv-mono">{{invoice.number}}</span>
    </div>
    <div class="iv-meta-cell">
      <span class="iv-kicker">{{config.label_due}}</span>
      <span class="iv-meta-value">{{invoice.due_date_id}}</span>
    </div>
  </section>

  <table class="iv-items">
    <thead>
      <tr>
        <th class="iv-col-qty">{{config.label_qty}}</th>
        <th class="iv-col-desc">{{config.label_description}}</th>
        <th class="iv-col-num">{{config.label_price}}</th>
        <th class="iv-col-num">{{config.label_discount}}</th>
        <th class="iv-col-num">{{config.label_amount}}</th>
      </tr>
    </thead>
    <tbody>
      {{#items}}
      <tr>
        <td class="iv-col-qty">{{qty_formatted}}</td>
        <td class="iv-col-desc">
          <div class="iv-item-name">{{name}}</div>
          {{#platform}}<div class="iv-item-sub">{{platform}}</div>{{/platform}}
        </td>
        <td class="iv-col-num iv-mono">{{unit_price_formatted}}</td>
        <td class="iv-col-num iv-mono">{{#has_item_discount}}− {{discount_value_formatted}}{{/has_item_discount}}{{^has_item_discount}}—{{/has_item_discount}}</td>
        <td class="iv-col-num iv-mono iv-bold">{{line_total_formatted}}</td>
      </tr>
      {{/items}}
    </tbody>
  </table>

  <section class="iv-totals">
    <div class="iv-total-row">
      <span class="iv-kicker">{{config.label_subtotal}}</span>
      <span class="iv-mono">{{summary.subtotal_formatted}}</span>
    </div>
    {{#summary.has_discount}}
    <div class="iv-total-row">
      <span class="iv-kicker">{{config.label_discount}}</span>
      <span class="iv-mono">− {{summary.discount_amount_formatted}}</span>
    </div>
    {{/summary.has_discount}}
    {{#summary.has_tax}}
    <div class="iv-total-row">
      <span class="iv-kicker">{{config.label_tax}}</span>
      <span class="iv-mono">{{summary.tax_amount_formatted}}</span>
    </div>
    {{/summary.has_tax}}
    <div class="iv-total-grand">
      <span>{{config.label_total}}</span>
      <span class="iv-mono">{{summary.total_formatted}}</span>
    </div>
    {{#summary.has_dp}}
    <div class="iv-dp-note">
      {{config.label_dp_plan}} — DP: <strong>{{summary.dp_amount_formatted}}</strong> · sisa: <strong>{{summary.dp_remainder_formatted}}</strong>
    </div>
    {{/summary.has_dp}}
  </section>

  {{#invoice.payment_terms}}
  <section class="iv-note-block">
    <div class="iv-kicker">{{config.label_terms}}</div>
    <div class="iv-note-body">{{invoice.payment_terms}}</div>
  </section>
  {{/invoice.payment_terms}}

  {{#invoice.notes}}
  <section class="iv-note-block">
    <div class="iv-kicker">{{config.label_notes}}</div>
    <div class="iv-note-body">{{invoice.notes}}</div>
  </section>
  {{/invoice.notes}}

  <footer class="iv-footer">
    <div class="iv-sign-block">
      {{#company.signature_path}}<img class="iv-sign" src="{{company.signature_path}}" alt="">{{/company.signature_path}}
      <div class="iv-sign-name">{{company.name}}</div>
    </div>
    {{#company.qris_path}}{{#config.show_qris}}
    <div class="iv-qris">
      <span class="iv-kicker">QRIS</span>
      <img src="{{company.qris_path}}" alt="QRIS">
    </div>
    {{/config.show_qris}}{{/company.qris_path}}
    <div class="iv-thanks">{{config.label_thanks}}</div>
  </footer>
</article>$HTML$;

  v_schema constant jsonb := $CFG${
    "fields": {
      "label_title":        {"type":"text","label":"Judul","default":"INVOICE","max":40},
      "label_billed_to":    {"type":"text","label":"Label ditagihkan","default":"Ditagihkan kepada","max":40},
      "label_payable_to":   {"type":"text","label":"Label pembayaran","default":"Pembayaran ke","max":40},
      "label_issue":        {"type":"text","label":"Label tanggal","default":"Tanggal","max":40},
      "label_number":       {"type":"text","label":"Label nomor","default":"Nomor","max":40},
      "label_due":          {"type":"text","label":"Label jatuh tempo","default":"Jatuh tempo","max":40},
      "label_description":  {"type":"text","label":"Kolom deskripsi","default":"Deskripsi","max":40},
      "label_qty":          {"type":"text","label":"Kolom Qty","default":"Qty","max":40},
      "label_price":        {"type":"text","label":"Kolom harga","default":"Harga","max":40},
      "label_amount":       {"type":"text","label":"Kolom jumlah","default":"Jumlah","max":40},
      "label_subtotal":     {"type":"text","label":"Label subtotal","default":"Subtotal","max":40},
      "label_discount":     {"type":"text","label":"Label diskon","default":"Diskon","max":40},
      "label_tax":          {"type":"text","label":"Label pajak","default":"Pajak","max":40},
      "label_total":        {"type":"text","label":"Label total","default":"Total","max":40},
      "label_terms":        {"type":"text","label":"Label syarat","default":"Syarat pembayaran","max":40},
      "label_notes":        {"type":"text","label":"Label catatan","default":"Catatan","max":40},
      "label_dp_plan":      {"type":"text","label":"Label rencana DP","default":"Rencana pembayaran","max":40},
      "label_thanks":       {"type":"text","label":"Baris penutup","default":"Terima kasih atas kepercayaan Anda.","max":120},
      "show_qris":          {"type":"boolean","label":"Tampilkan QRIS","default":true}
    }
  }$CFG$::jsonb;

  v_default_config constant jsonb := $DEF${
    "label_title":"INVOICE",
    "label_billed_to":"Ditagihkan kepada",
    "label_payable_to":"Pembayaran ke",
    "label_issue":"Tanggal",
    "label_number":"Nomor",
    "label_due":"Jatuh tempo",
    "label_description":"Deskripsi",
    "label_qty":"Qty",
    "label_price":"Harga",
    "label_amount":"Jumlah",
    "label_subtotal":"Subtotal",
    "label_discount":"Diskon",
    "label_tax":"Pajak",
    "label_total":"Total",
    "label_terms":"Syarat pembayaran",
    "label_notes":"Catatan",
    "label_dp_plan":"Rencana pembayaran",
    "label_thanks":"Terima kasih atas kepercayaan Anda.",
    "show_qris":true
  }$DEF$::jsonb;

  -- --------------------------------------------------------------------------
  -- 1. MONOLITH — pure monochrome, Inter, hairlines, generous whitespace
  -- --------------------------------------------------------------------------
  v_css_monolith constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:48px 56px;background:#fff;color:#0a0a0a;font-family:'Inter',system-ui,sans-serif;font-size:11.5px;line-height:1.55}
.iv-title-row{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:16px;border-bottom:1px solid #0a0a0a;margin-bottom:32px}
.iv-title{font-size:11px;font-weight:600;letter-spacing:.42em;text-transform:uppercase;margin:0}
.iv-title-number{font-size:28px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.iv-header{display:grid;grid-template-columns:1fr 1fr;gap:32px;padding-bottom:24px;border-bottom:1px solid #e5e5e5;margin-bottom:24px}
.iv-logo-wrap img{max-height:28px;width:auto;margin-bottom:8px}
.iv-brand-name{font-weight:600;font-size:14px;letter-spacing:-.005em}
.iv-brand-sub{color:#525252;margin-top:2px}
.iv-payable{text-align:right}
.iv-payable-line{font-weight:500;color:#0a0a0a;margin-top:4px}
.iv-muted{color:#737373;font-weight:400}
.iv-kicker{font-size:9.5px;letter-spacing:.2em;text-transform:uppercase;font-weight:500;color:#737373}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;margin-bottom:28px}
.iv-meta-cell{display:flex;flex-direction:column;gap:4px}
.iv-meta-value{color:#0a0a0a;font-size:12px;font-weight:500;margin-top:2px}
.iv-meta-sub{color:#737373;font-size:11px;font-variant-numeric:tabular-nums}
.iv-mono{font-variant-numeric:tabular-nums}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;margin-bottom:24px}
.iv-items thead th{text-align:left;padding:10px 0;border-bottom:1px solid #0a0a0a;font-size:9.5px;font-weight:500;letter-spacing:.18em;text-transform:uppercase;color:#525252}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:40px}
.iv-items tbody td{padding:14px 0;border-bottom:1px solid #f0f0f0;vertical-align:top;font-size:12px}
.iv-items tbody tr:last-child td{border-bottom:0}
.iv-item-name{font-weight:500}
.iv-item-sub{color:#737373;font-size:10.5px;margin-top:2px;text-transform:lowercase;letter-spacing:.02em}
.iv-totals{margin-left:auto;width:min(340px,100%);display:flex;flex-direction:column;gap:6px;padding-top:4px;border-top:1px solid #e5e5e5;padding-top:14px}
.iv-total-row{display:flex;justify-content:space-between;font-size:12px;color:#525252}
.iv-total-row > .iv-mono{color:#0a0a0a}
.iv-total-grand{display:flex;justify-content:space-between;padding-top:12px;border-top:1px solid #0a0a0a;margin-top:8px;font-size:15px;font-weight:600}
.iv-dp-note{margin-top:10px;font-size:11px;color:#525252;padding-left:12px;border-left:2px solid #0a0a0a}
.iv-note-block{margin-top:20px;display:flex;flex-direction:column;gap:6px}
.iv-note-body{white-space:pre-wrap;color:#3a3a3a;font-size:11.5px}
.iv-footer{margin-top:40px;padding-top:20px;border-top:1px solid #e5e5e5;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
.iv-sign-block{display:flex;flex-direction:column;align-items:flex-start;gap:4px}
.iv-sign{height:44px;max-width:160px;object-fit:contain}
.iv-sign-name{font-size:11px;color:#525252}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:72px;width:auto}
.iv-thanks{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:#525252;max-width:220px;text-align:right}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 2. EXECUTIVE — Instrument Serif title, ivory paper, single oxblood accent
  -- --------------------------------------------------------------------------
  v_css_executive constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:52px 60px;background:#faf8f3;color:#1f1f1f;font-family:'Inter',system-ui,sans-serif;font-size:11.5px;line-height:1.6}
.iv-title-row{text-align:center;margin-bottom:28px;padding-bottom:20px;border-bottom:1px solid #cfc8b6}
.iv-title{font-family:'Instrument Serif',Georgia,serif;font-size:56px;font-weight:400;letter-spacing:.01em;margin:0;color:#1f1f1f;line-height:1}
.iv-title-number{display:block;margin-top:6px;font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:#6b1f2b;font-weight:500}
.iv-header{display:grid;grid-template-columns:1.2fr 1fr;gap:28px;margin-bottom:28px}
.iv-card{background:transparent}
.iv-logo-wrap img{max-height:32px;width:auto;margin-bottom:8px}
.iv-brand-name{font-family:'Instrument Serif',Georgia,serif;font-size:22px;font-weight:400;color:#1f1f1f;letter-spacing:.005em}
.iv-brand-sub{color:#5d5648;margin-top:2px;font-size:11px}
.iv-payable{text-align:right}
.iv-payable-line{font-weight:500;color:#1f1f1f;margin-top:4px}
.iv-muted{color:#8a8571;font-weight:400;font-style:italic}
.iv-kicker{font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-size:13px;color:#6b1f2b;font-weight:400;letter-spacing:.01em;text-transform:none}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;margin-bottom:28px;padding:18px 20px;background:#fff;border:1px solid #cfc8b6}
.iv-meta-cell{display:flex;flex-direction:column;gap:3px}
.iv-meta-value{color:#1f1f1f;font-size:12.5px;font-weight:500;margin-top:2px}
.iv-meta-sub{color:#6b6454;font-size:11px}
.iv-mono{font-variant-numeric:tabular-nums}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;margin-bottom:24px;background:#fff;border:1px solid #cfc8b6}
.iv-items thead th{text-align:left;padding:12px 16px;font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-size:14px;font-weight:400;color:#6b1f2b;border-bottom:1px solid #cfc8b6}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:48px}
.iv-items tbody td{padding:14px 16px;border-bottom:1px solid #ece6d5;vertical-align:top;font-size:12px}
.iv-items tbody tr:last-child td{border-bottom:0}
.iv-item-name{font-weight:500}
.iv-item-sub{color:#8a8571;font-size:10.5px;margin-top:2px;font-style:italic}
.iv-totals{margin-left:auto;width:min(360px,100%);background:#fff;border:1px solid #cfc8b6;padding:16px 20px;display:flex;flex-direction:column;gap:6px}
.iv-total-row{display:flex;justify-content:space-between;font-size:12px;color:#5d5648}
.iv-total-row > .iv-mono{color:#1f1f1f}
.iv-total-grand{display:flex;justify-content:space-between;padding:12px 0 0;border-top:1px solid #6b1f2b;margin-top:8px;font-family:'Instrument Serif',Georgia,serif;font-size:22px;font-weight:400;color:#6b1f2b}
.iv-total-grand .iv-mono{color:#6b1f2b}
.iv-dp-note{margin-top:10px;font-size:10.5px;color:#5d5648;font-style:italic}
.iv-note-block{margin-top:18px;background:#fff;border:1px solid #cfc8b6;padding:14px 20px}
.iv-note-body{white-space:pre-wrap;color:#2f2f2f;margin-top:4px;font-size:11.5px}
.iv-footer{margin-top:36px;padding-top:24px;border-top:1px solid #cfc8b6;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
.iv-sign-block{display:flex;flex-direction:column;gap:4px}
.iv-sign{height:48px;max-width:180px;object-fit:contain}
.iv-sign-name{font-family:'Instrument Serif',Georgia,serif;font-size:13px;color:#1f1f1f;font-style:italic}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:80px;width:auto;background:#fff;padding:4px;border:1px solid #cfc8b6}
.iv-thanks{font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-size:14px;color:#6b1f2b;max-width:260px;text-align:right}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 3. LEDGER — IBM Plex Sans + Mono, ruled grid, midnight accent
  -- --------------------------------------------------------------------------
  v_css_ledger constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:44px 52px;background:#fff;color:#121212;font-family:'IBM Plex Sans',system-ui,sans-serif;font-size:11px;line-height:1.5}
.iv-title-row{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;background:#0f1e3d;color:#fff;margin-bottom:0}
.iv-title{font-size:12px;font-weight:600;letter-spacing:.32em;text-transform:uppercase;margin:0}
.iv-title-number{font-family:'IBM Plex Mono',monospace;font-size:14px;font-weight:500;color:#cfd9ef;letter-spacing:.04em}
.iv-header{display:grid;grid-template-columns:1fr 1fr;gap:0;border:1px solid #121212;border-top:0}
.iv-card{padding:16px 18px}
.iv-brand{border-right:1px solid #121212}
.iv-logo-wrap img{max-height:28px;width:auto;margin-bottom:8px}
.iv-brand-name{font-weight:600;font-size:13px;letter-spacing:.02em}
.iv-brand-sub{color:#4a4a4a;margin-top:2px;font-size:10.5px}
.iv-payable-line{font-weight:500;color:#121212;margin-top:4px;font-family:'IBM Plex Mono',monospace;font-size:11.5px}
.iv-muted{color:#737373;font-weight:400;font-family:'IBM Plex Sans',sans-serif}
.iv-kicker{font-size:9.5px;letter-spacing:.18em;text-transform:uppercase;font-weight:600;color:#0f1e3d}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border:1px solid #121212;border-top:0}
.iv-meta-cell{padding:12px 18px;display:flex;flex-direction:column;gap:3px;border-right:1px solid #e5e5e5}
.iv-meta-cell:last-child{border-right:0}
.iv-meta-value{font-family:'IBM Plex Mono',monospace;color:#121212;font-size:11.5px;margin-top:2px}
.iv-meta-sub{color:#4a4a4a;font-size:10.5px;font-family:'IBM Plex Mono',monospace}
.iv-mono{font-family:'IBM Plex Mono',monospace;font-variant-numeric:tabular-nums}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;border:1px solid #121212;border-top:0}
.iv-items thead th{text-align:left;padding:10px 18px;background:#f5f5f5;border-bottom:1px solid #121212;font-size:9.5px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#121212}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:56px;font-family:'IBM Plex Mono',monospace}
.iv-items tbody td{padding:11px 18px;border-top:1px solid #ededed;vertical-align:top;font-size:11.5px}
.iv-items tbody td.iv-col-qty{font-family:'IBM Plex Mono',monospace}
.iv-item-name{font-weight:500}
.iv-item-sub{color:#737373;font-size:10px;margin-top:2px;font-family:'IBM Plex Mono',monospace;text-transform:lowercase}
.iv-totals{border:1px solid #121212;border-top:0;padding:14px 18px;display:flex;flex-direction:column;gap:5px}
.iv-total-row{display:flex;justify-content:space-between;font-size:11.5px;color:#4a4a4a}
.iv-total-row > .iv-mono{color:#121212}
.iv-total-grand{display:flex;justify-content:space-between;padding:10px 14px;margin-top:8px;background:#0f1e3d;color:#fff;font-size:14px;font-weight:600;letter-spacing:.04em;text-transform:uppercase}
.iv-total-grand .iv-mono{color:#fff;font-family:'IBM Plex Mono',monospace;font-weight:500;text-transform:none;letter-spacing:.02em}
.iv-dp-note{margin-top:8px;font-size:10.5px;color:#4a4a4a;padding:8px 10px;background:#f5f5f5;border-left:3px solid #0f1e3d}
.iv-note-block{margin-top:14px;border:1px solid #121212;padding:12px 18px}
.iv-note-body{white-space:pre-wrap;color:#2a2a2a;margin-top:4px;font-size:11px}
.iv-footer{margin-top:20px;border:1px solid #121212;padding:16px 18px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px}
.iv-sign-block{display:flex;flex-direction:column;gap:4px}
.iv-sign{height:40px;max-width:160px;object-fit:contain}
.iv-sign-name{font-size:11px;color:#4a4a4a;font-family:'IBM Plex Mono',monospace}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:70px;width:auto}
.iv-thanks{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#4a4a4a;max-width:200px;text-align:right}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 4. STATEMENT — full-width black header band, oversized number
  -- --------------------------------------------------------------------------
  v_css_statement constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:0;background:#fff;color:#0a0a0a;font-family:'Inter',system-ui,sans-serif;font-size:11.5px;line-height:1.55}
.iv{padding:0 0 52px}
.iv-title-row{background:#0a0a0a;color:#fff;padding:40px 56px 44px;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
.iv-title{font-family:'Space Grotesk',sans-serif;font-size:11px;font-weight:500;letter-spacing:.42em;text-transform:uppercase;margin:0;color:#a3a3a3}
.iv-title-number{font-family:'Space Grotesk',sans-serif;font-size:56px;font-weight:700;letter-spacing:-.035em;line-height:1;color:#fff}
.iv-header{display:grid;grid-template-columns:1fr 1fr;gap:32px;padding:32px 56px 0}
.iv-logo-wrap img{max-height:32px;width:auto;margin-bottom:8px}
.iv-brand-name{font-family:'Space Grotesk',sans-serif;font-size:17px;font-weight:700;letter-spacing:-.01em}
.iv-brand-sub{color:#525252;margin-top:2px}
.iv-payable{text-align:right}
.iv-payable-line{font-family:'Space Grotesk',sans-serif;font-weight:500;color:#0a0a0a;margin-top:4px;font-size:13px}
.iv-muted{color:#737373;font-weight:400;font-family:'Inter',sans-serif}
.iv-kicker{font-family:'Space Grotesk',sans-serif;font-size:9.5px;letter-spacing:.24em;text-transform:uppercase;font-weight:500;color:#737373}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;padding:24px 56px 0}
.iv-meta-cell{display:flex;flex-direction:column;gap:3px;padding:14px 0;border-top:1px solid #0a0a0a}
.iv-meta-value{font-family:'Space Grotesk',sans-serif;color:#0a0a0a;font-size:13px;font-weight:500;margin-top:2px}
.iv-meta-sub{color:#737373;font-size:11px}
.iv-mono{font-variant-numeric:tabular-nums}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;margin:16px 0 0;padding:0 56px}
.iv-items{display:table;width:calc(100% - 112px);margin:16px 56px 0}
.iv-items thead th{text-align:left;padding:12px 0;font-family:'Space Grotesk',sans-serif;font-size:9.5px;font-weight:500;letter-spacing:.22em;text-transform:uppercase;color:#737373;border-bottom:2px solid #0a0a0a}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:44px;font-family:'Space Grotesk',sans-serif;font-weight:500}
.iv-items tbody td{padding:16px 0;border-bottom:1px solid #e5e5e5;vertical-align:top;font-size:12px}
.iv-item-name{font-family:'Space Grotesk',sans-serif;font-weight:500;font-size:13px}
.iv-item-sub{color:#737373;font-size:10.5px;margin-top:2px;text-transform:lowercase}
.iv-totals{margin:24px 56px 0;display:flex;flex-direction:column;gap:6px;width:min(340px,100%);margin-left:auto;margin-right:56px}
.iv-total-row{display:flex;justify-content:space-between;font-size:12px;color:#525252}
.iv-total-row > .iv-mono{color:#0a0a0a}
.iv-total-grand{display:flex;justify-content:space-between;padding:14px 18px;margin-top:8px;background:#0a0a0a;color:#fff;font-family:'Space Grotesk',sans-serif;font-size:16px;font-weight:700;letter-spacing:-.005em}
.iv-total-grand .iv-mono{color:#fff}
.iv-dp-note{margin-top:10px;padding:10px 14px;background:#f5f5f5;font-size:11px;color:#525252;border-left:3px solid #0a0a0a}
.iv-note-block{margin:20px 56px 0;padding:14px 0;border-top:1px solid #e5e5e5;display:flex;flex-direction:column;gap:4px}
.iv-note-body{white-space:pre-wrap;color:#2a2a2a;font-size:11.5px}
.iv-footer{margin:32px 56px 0;padding-top:24px;border-top:1px solid #0a0a0a;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
.iv-sign-block{display:flex;flex-direction:column;gap:4px}
.iv-sign{height:44px;max-width:160px;object-fit:contain}
.iv-sign-name{font-family:'Space Grotesk',sans-serif;font-size:12px;color:#525252;font-weight:500}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:72px;width:auto}
.iv-thanks{font-family:'Space Grotesk',sans-serif;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#525252;max-width:240px;text-align:right;font-weight:500}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 5. BOUTIQUE — Playfair italic title, warm paper, brass accent
  -- --------------------------------------------------------------------------
  v_css_boutique constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,700;1,500;1,700&family=Inter:wght@400;500;600&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:56px 64px;background:#f3efe8;color:#2a1e14;font-family:'Inter',system-ui,sans-serif;font-size:11px;line-height:1.6}
.iv-title-row{text-align:center;margin-bottom:28px}
.iv-title{font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:52px;font-weight:500;letter-spacing:-.01em;margin:0;color:#2a1e14;line-height:1}
.iv-title-number{display:block;margin-top:8px;font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:#8a6e4f;font-weight:500}
.iv-header{display:grid;grid-template-columns:1fr 1fr;gap:0;background:#fff;border:1px solid #d9cfc0;margin-bottom:0}
.iv-card{padding:18px 22px}
.iv-brand{border-right:1px solid #d9cfc0}
.iv-logo-wrap img{max-height:30px;width:auto;margin-bottom:8px}
.iv-brand-name{font-family:'Playfair Display',Georgia,serif;font-size:20px;font-weight:700;letter-spacing:.005em;color:#2a1e14}
.iv-brand-sub{color:#6b5744;margin-top:2px;font-size:10.5px}
.iv-payable-line{font-weight:500;color:#2a1e14;margin-top:4px}
.iv-muted{color:#9c8a73;font-weight:400;font-style:italic}
.iv-kicker{font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:12px;color:#8a6e4f;font-weight:500;letter-spacing:.01em;text-transform:none}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:0;background:#fff;border:1px solid #d9cfc0;border-top:0}
.iv-meta-cell{padding:12px 20px;display:flex;flex-direction:column;gap:3px;border-right:1px solid #ede4d6}
.iv-meta-cell:last-child{border-right:0}
.iv-meta-value{color:#2a1e14;font-size:12px;font-weight:500;margin-top:2px}
.iv-meta-sub{color:#6b5744;font-size:10.5px}
.iv-mono{font-variant-numeric:tabular-nums}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;background:#fff;border:1px solid #d9cfc0;border-top:0}
.iv-items thead th{text-align:left;padding:12px 20px;background:#faf5ec;border-bottom:1px solid #c7b89d;font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:13px;font-weight:500;color:#8a6e4f}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:50px}
.iv-items tbody td{padding:13px 20px;border-top:1px solid #ede4d6;vertical-align:top;font-size:11.5px}
.iv-item-name{font-weight:500}
.iv-item-sub{color:#9c8a73;font-size:10.5px;margin-top:2px;font-style:italic}
.iv-totals{background:#fff;border:1px solid #d9cfc0;border-top:0;padding:16px 20px;display:flex;flex-direction:column;gap:5px}
.iv-total-row{display:flex;justify-content:space-between;font-size:12px;color:#6b5744}
.iv-total-row > .iv-mono{color:#2a1e14}
.iv-total-grand{display:flex;justify-content:space-between;padding:12px 16px;margin-top:8px;background:#2a1e14;color:#faf5ec;font-family:'Playfair Display',Georgia,serif;font-size:18px;font-weight:700}
.iv-total-grand .iv-mono{color:#faf5ec}
.iv-dp-note{margin-top:10px;padding:10px 14px;background:#faf5ec;font-size:10.5px;color:#6b5744;border-left:3px solid #8a6e4f;font-style:italic}
.iv-note-block{margin-top:16px;background:#fff;border:1px solid #d9cfc0;padding:14px 20px}
.iv-note-body{white-space:pre-wrap;color:#4a3826;margin-top:4px;font-size:11.5px}
.iv-footer{margin-top:20px;background:#fff;border:1px solid #d9cfc0;padding:22px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px}
.iv-sign-block{display:flex;flex-direction:column;gap:4px}
.iv-sign{height:44px;max-width:160px;object-fit:contain}
.iv-sign-name{font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:13px;color:#2a1e14}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:80px;width:auto;background:#fff;padding:4px;border:1px solid #d9cfc0}
.iv-thanks{font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:14px;color:#8a6e4f;max-width:260px;text-align:right}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 6. OXFORD — Stripe-like, deep oxford blue single accent, Inter only
  -- --------------------------------------------------------------------------
  v_css_oxford constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:48px 56px;background:#fff;color:#1a2b40;font-family:'Inter',system-ui,sans-serif;font-size:11.5px;line-height:1.55}
.iv-title-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:28px}
.iv-title{font-size:22px;font-weight:700;letter-spacing:-.02em;color:#0a2540;margin:0}
.iv-title-number{font-size:13px;color:#4a5a73;font-variant-numeric:tabular-nums;font-weight:500}
.iv-header{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:20px 24px;background:#f4f7fb;border-radius:8px;margin-bottom:20px}
.iv-logo-wrap img{max-height:28px;width:auto;margin-bottom:8px}
.iv-brand-name{font-weight:600;font-size:14px;color:#0a2540;letter-spacing:-.005em}
.iv-brand-sub{color:#4a5a73;margin-top:2px;font-size:11px}
.iv-payable{text-align:right}
.iv-payable-line{font-weight:500;color:#0a2540;margin-top:4px}
.iv-muted{color:#8a95a5;font-weight:400}
.iv-kicker{font-size:10px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;color:#4a5a73}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;padding:0 24px 20px;margin-bottom:20px;border-bottom:1px solid #e5eaf2}
.iv-meta-cell{display:flex;flex-direction:column;gap:3px}
.iv-meta-value{color:#0a2540;font-size:12.5px;font-weight:500;margin-top:2px}
.iv-meta-sub{color:#4a5a73;font-size:11px}
.iv-mono{font-variant-numeric:tabular-nums}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;margin-bottom:0}
.iv-items thead th{text-align:left;padding:10px 12px;background:#0a2540;color:#fff;font-size:10px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;border:0}
.iv-items thead th:first-child{border-top-left-radius:6px;border-bottom-left-radius:6px}
.iv-items thead th:last-child{border-top-right-radius:6px;border-bottom-right-radius:6px}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:50px}
.iv-items tbody td{padding:13px 12px;border-bottom:1px solid #e5eaf2;vertical-align:top;font-size:12px}
.iv-items tbody tr:last-child td{border-bottom:0}
.iv-item-name{font-weight:500;color:#0a2540}
.iv-item-sub{color:#8a95a5;font-size:10.5px;margin-top:2px;text-transform:lowercase}
.iv-totals{margin-left:auto;width:min(360px,100%);padding:16px 20px;background:#f4f7fb;border-radius:8px;display:flex;flex-direction:column;gap:6px;margin-top:8px}
.iv-total-row{display:flex;justify-content:space-between;font-size:12px;color:#4a5a73}
.iv-total-row > .iv-mono{color:#0a2540}
.iv-total-grand{display:flex;justify-content:space-between;padding:12px 16px;margin-top:8px;background:#0a2540;color:#fff;border-radius:6px;font-size:15px;font-weight:600}
.iv-total-grand .iv-mono{color:#fff}
.iv-dp-note{margin-top:10px;font-size:11px;color:#4a5a73;padding:10px 12px;background:#fff;border:1px solid #e5eaf2;border-radius:6px;border-left:3px solid #0a2540}
.iv-note-block{margin-top:16px;padding:14px 16px;background:#f4f7fb;border-radius:8px}
.iv-note-body{white-space:pre-wrap;color:#1a2b40;margin-top:4px;font-size:11.5px}
.iv-footer{margin-top:24px;padding-top:20px;border-top:1px solid #e5eaf2;display:flex;justify-content:space-between;align-items:flex-end;gap:20px}
.iv-sign-block{display:flex;flex-direction:column;gap:4px}
.iv-sign{height:44px;max-width:160px;object-fit:contain}
.iv-sign-name{font-size:11.5px;color:#4a5a73;font-weight:500}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:72px;width:auto;border-radius:6px}
.iv-thanks{font-size:11px;color:#4a5a73;max-width:240px;text-align:right}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 7. NORDIC — asymmetric, generous whitespace, no accent
  -- --------------------------------------------------------------------------
  v_css_nordic constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:64px 72px;background:#f7f7f5;color:#121212;font-family:'Inter',system-ui,sans-serif;font-size:11.5px;line-height:1.65}
.iv-title-row{display:grid;grid-template-columns:1fr auto;gap:40px;margin-bottom:48px;padding-bottom:28px;border-bottom:1px solid #121212}
.iv-title{font-family:'Space Grotesk',sans-serif;font-size:11px;font-weight:500;letter-spacing:.42em;text-transform:uppercase;margin:0;color:#525252;align-self:end}
.iv-title-number{font-family:'Space Grotesk',sans-serif;font-size:38px;font-weight:500;letter-spacing:-.025em;line-height:1}
.iv-header{display:grid;grid-template-columns:5fr 4fr;gap:40px;margin-bottom:40px}
.iv-logo-wrap img{max-height:30px;width:auto;margin-bottom:10px}
.iv-brand-name{font-family:'Space Grotesk',sans-serif;font-size:18px;font-weight:500;letter-spacing:-.005em}
.iv-brand-sub{color:#525252;margin-top:2px;font-size:11px}
.iv-payable-line{font-weight:500;color:#121212;margin-top:4px}
.iv-muted{color:#8a8a8a;font-weight:400}
.iv-kicker{font-family:'Space Grotesk',sans-serif;font-size:10px;letter-spacing:.24em;text-transform:uppercase;font-weight:500;color:#737373}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:28px;margin-bottom:40px}
.iv-meta-cell{display:flex;flex-direction:column;gap:4px}
.iv-meta-value{color:#121212;font-size:12.5px;font-weight:500;margin-top:2px}
.iv-meta-sub{color:#737373;font-size:11px}
.iv-mono{font-variant-numeric:tabular-nums}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;margin-bottom:32px}
.iv-items thead th{text-align:left;padding:14px 0;border-bottom:1px solid #121212;font-family:'Space Grotesk',sans-serif;font-size:10px;font-weight:500;letter-spacing:.22em;text-transform:uppercase;color:#525252}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:44px}
.iv-items tbody td{padding:16px 0;border-bottom:1px solid #e5e5e3;vertical-align:top;font-size:12px}
.iv-items tbody tr:last-child td{border-bottom:0}
.iv-item-name{font-family:'Space Grotesk',sans-serif;font-weight:500;font-size:13px}
.iv-item-sub{color:#737373;font-size:10.5px;margin-top:2px;text-transform:lowercase}
.iv-totals{margin-left:auto;width:min(360px,100%);display:flex;flex-direction:column;gap:6px;padding-top:16px;border-top:1px solid #121212}
.iv-total-row{display:flex;justify-content:space-between;font-size:12px;color:#525252}
.iv-total-row > .iv-mono{color:#121212}
.iv-total-grand{display:flex;justify-content:space-between;padding-top:14px;border-top:1px solid #121212;margin-top:10px;font-family:'Space Grotesk',sans-serif;font-size:20px;font-weight:700;letter-spacing:-.01em}
.iv-dp-note{margin-top:12px;font-size:11px;color:#525252;padding-left:14px;border-left:2px solid #121212}
.iv-note-block{margin-top:28px;display:flex;flex-direction:column;gap:6px}
.iv-note-body{white-space:pre-wrap;color:#2a2a2a;font-size:11.5px}
.iv-footer{margin-top:48px;padding-top:24px;border-top:1px solid #121212;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}
.iv-sign-block{display:flex;flex-direction:column;gap:4px}
.iv-sign{height:48px;max-width:180px;object-fit:contain}
.iv-sign-name{font-family:'Space Grotesk',sans-serif;font-size:12px;color:#525252;font-weight:500}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:80px;width:auto}
.iv-thanks{font-family:'Space Grotesk',sans-serif;font-size:10px;letter-spacing:.24em;text-transform:uppercase;color:#525252;max-width:220px;text-align:right;font-weight:500}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 8. LEGAL — bordered frame, small caps, serif throughout
  -- --------------------------------------------------------------------------
  v_css_legal constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Libre+Caslon+Display&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:40px;background:#fff;color:#1a1a1a;font-family:'EB Garamond',Georgia,serif;font-size:12.5px;line-height:1.55}
.iv{border:1px solid #1a1a1a;padding:36px 44px;position:relative}
.iv::before{content:"";position:absolute;inset:4px;border:1px solid #1a1a1a;pointer-events:none}
.iv > *{position:relative}
.iv-title-row{text-align:center;padding-bottom:20px;border-bottom:1px solid #1a1a1a;margin-bottom:28px}
.iv-title{font-family:'Libre Caslon Display',Georgia,serif;font-size:42px;font-weight:400;letter-spacing:.14em;text-transform:uppercase;margin:0;color:#1a1a1a;line-height:1}
.iv-title-number{display:block;margin-top:6px;font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:#525252;font-weight:500;font-family:'EB Garamond',serif}
.iv-header{display:grid;grid-template-columns:1fr 1fr;gap:32px;padding-bottom:20px;border-bottom:1px solid #d4d4d4;margin-bottom:20px}
.iv-logo-wrap img{max-height:30px;width:auto;margin-bottom:8px}
.iv-brand-name{font-family:'Libre Caslon Display',Georgia,serif;font-size:18px;font-weight:400;letter-spacing:.04em;text-transform:uppercase;color:#1a1a1a}
.iv-brand-sub{color:#525252;margin-top:2px;font-size:12px;font-style:italic}
.iv-payable{text-align:right}
.iv-payable-line{font-weight:500;color:#1a1a1a;margin-top:4px}
.iv-muted{color:#8a8a8a;font-style:italic;font-weight:400}
.iv-kicker{font-family:'EB Garamond',serif;font-variant:small-caps;font-size:12px;letter-spacing:.14em;color:#525252;font-weight:600;text-transform:none}
.iv-meta{display:grid;grid-template-columns:repeat(2,1fr);gap:16px 40px;padding-bottom:20px;border-bottom:1px solid #d4d4d4;margin-bottom:20px}
.iv-meta-cell{display:grid;grid-template-columns:140px 1fr;align-items:baseline;gap:12px}
.iv-meta-value{color:#1a1a1a;font-size:13px;font-weight:500}
.iv-meta-sub{color:#525252;font-size:11.5px;font-style:italic}
.iv-mono{font-variant-numeric:tabular-nums;letter-spacing:.01em}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;margin-bottom:20px;border-top:1px solid #1a1a1a;border-bottom:1px solid #1a1a1a}
.iv-items thead th{text-align:left;padding:10px 0;font-variant:small-caps;font-size:12px;font-weight:600;letter-spacing:.1em;color:#1a1a1a;border-bottom:1px solid #1a1a1a}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:50px}
.iv-items tbody td{padding:12px 0;border-bottom:1px solid #ededed;vertical-align:top;font-size:12.5px}
.iv-items tbody tr:last-child td{border-bottom:0}
.iv-item-name{font-weight:500}
.iv-item-sub{color:#737373;font-size:11px;margin-top:2px;font-style:italic}
.iv-totals{margin-left:auto;width:min(320px,100%);display:flex;flex-direction:column;gap:5px}
.iv-total-row{display:flex;justify-content:space-between;font-size:12.5px;color:#525252}
.iv-total-row > .iv-mono{color:#1a1a1a}
.iv-total-grand{display:flex;justify-content:space-between;padding:10px 14px;margin-top:10px;background:#1a1a1a;color:#fff;font-variant:small-caps;font-size:16px;font-weight:600;letter-spacing:.08em}
.iv-total-grand .iv-mono{color:#fff;font-variant:normal;letter-spacing:.01em}
.iv-dp-note{margin-top:10px;padding:10px 14px;background:#fafafa;font-size:11.5px;color:#525252;border-left:2px solid #1a1a1a;font-style:italic}
.iv-note-block{margin-top:16px;padding:12px 0;border-top:1px solid #d4d4d4;display:flex;flex-direction:column;gap:4px}
.iv-note-body{white-space:pre-wrap;color:#2a2a2a;font-size:12px}
.iv-footer{margin-top:28px;padding-top:20px;border-top:1px solid #1a1a1a;display:flex;justify-content:space-between;align-items:flex-end;gap:20px}
.iv-sign-block{display:flex;flex-direction:column;gap:4px}
.iv-sign{height:48px;max-width:180px;object-fit:contain}
.iv-sign-name{font-family:'Libre Caslon Display',serif;font-size:13px;color:#1a1a1a;letter-spacing:.04em}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:78px;width:auto}
.iv-thanks{font-family:'EB Garamond',serif;font-style:italic;font-size:14px;color:#525252;max-width:240px;text-align:right}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 9. COMPACT — dense single-page A4 for print + archive
  -- --------------------------------------------------------------------------
  v_css_compact constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:28px 32px;background:#fff;color:#0a0a0a;font-family:'Inter',system-ui,sans-serif;font-size:10.5px;line-height:1.45}
.iv-title-row{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:10px;border-bottom:2px solid #0a0a0a;margin-bottom:14px}
.iv-title{font-size:10px;font-weight:600;letter-spacing:.3em;text-transform:uppercase;margin:0}
.iv-title-number{font-family:'IBM Plex Mono',monospace;font-size:16px;font-weight:500;letter-spacing:.02em}
.iv-header{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding-bottom:10px;border-bottom:1px solid #d4d4d4;margin-bottom:10px}
.iv-logo-wrap img{max-height:24px;width:auto;margin-bottom:4px}
.iv-brand-name{font-weight:700;font-size:12px}
.iv-brand-sub{color:#525252;margin-top:1px;font-size:10px}
.iv-payable{text-align:right}
.iv-payable-line{font-family:'IBM Plex Mono',monospace;font-weight:500;color:#0a0a0a;margin-top:2px;font-size:10.5px}
.iv-muted{color:#737373;font-weight:400;font-family:'Inter',sans-serif}
.iv-kicker{font-size:9px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;color:#525252}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding-bottom:10px;border-bottom:1px solid #d4d4d4;margin-bottom:10px}
.iv-meta-cell{display:flex;flex-direction:column;gap:2px}
.iv-meta-value{color:#0a0a0a;font-size:11px;font-weight:500;margin-top:1px}
.iv-meta-sub{color:#525252;font-size:10px;font-family:'IBM Plex Mono',monospace}
.iv-mono{font-family:'IBM Plex Mono',monospace;font-variant-numeric:tabular-nums}
.iv-bold{font-weight:700}
.iv-items{width:100%;border-collapse:collapse;margin-bottom:10px;border:1px solid #0a0a0a}
.iv-items thead th{text-align:left;padding:6px 10px;background:#0a0a0a;color:#fff;font-size:9px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:40px}
.iv-items tbody td{padding:7px 10px;border-top:1px solid #ededed;vertical-align:top;font-size:10.5px}
.iv-item-name{font-weight:500}
.iv-item-sub{color:#737373;font-size:9.5px;margin-top:1px;text-transform:lowercase}
.iv-totals{margin-left:auto;width:min(260px,100%);display:flex;flex-direction:column;gap:3px}
.iv-total-row{display:flex;justify-content:space-between;font-size:10.5px;color:#525252}
.iv-total-row > .iv-mono{color:#0a0a0a}
.iv-total-grand{display:flex;justify-content:space-between;padding:6px 10px;margin-top:4px;background:#0a0a0a;color:#fff;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}
.iv-total-grand .iv-mono{color:#fff;text-transform:none;letter-spacing:.01em;font-weight:500}
.iv-dp-note{margin-top:6px;padding:6px 10px;background:#f5f5f5;font-size:9.5px;color:#525252;border-left:2px solid #0a0a0a}
.iv-note-block{margin-top:10px;padding:8px 10px;border:1px solid #d4d4d4;display:flex;flex-direction:column;gap:3px}
.iv-note-body{white-space:pre-wrap;color:#2a2a2a;font-size:10px}
.iv-footer{margin-top:14px;padding-top:10px;border-top:1px solid #0a0a0a;display:flex;justify-content:space-between;align-items:flex-end;gap:14px}
.iv-sign-block{display:flex;flex-direction:column;gap:2px}
.iv-sign{height:32px;max-width:140px;object-fit:contain}
.iv-sign-name{font-size:10px;color:#525252;font-weight:500}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:2px}
.iv-qris img{height:56px;width:auto}
.iv-thanks{font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:#525252;max-width:180px;text-align:right}
@media print{body{padding:14mm}.iv-footer{page-break-inside:avoid}}
$CSS$;

  -- --------------------------------------------------------------------------
  -- 10. FOREST — Spectral serif title, subdued forest-green single accent
  -- --------------------------------------------------------------------------
  v_css_forest constant text := $CSS$
@import url('https://fonts.googleapis.com/css2?family=Spectral:wght@400;500;600&family=Inter:wght@400;500;600&display=swap');
*{box-sizing:border-box}
body{margin:0;padding:48px 56px;background:#fff;color:#141e18;font-family:'Inter',system-ui,sans-serif;font-size:11.5px;line-height:1.6}
.iv-title-row{display:grid;grid-template-columns:auto 1fr;align-items:baseline;gap:16px;padding-bottom:16px;border-bottom:1px solid #0f4a35;margin-bottom:28px}
.iv-title{font-family:'Spectral',Georgia,serif;font-size:34px;font-weight:500;letter-spacing:-.01em;margin:0;color:#0f4a35;line-height:1}
.iv-title-number{font-size:11.5px;color:#4a5a51;font-variant-numeric:tabular-nums;font-weight:500;justify-self:end}
.iv-header{display:grid;grid-template-columns:1.2fr 1fr;gap:28px;margin-bottom:24px}
.iv-logo-wrap img{max-height:30px;width:auto;margin-bottom:8px}
.iv-brand-name{font-family:'Spectral',serif;font-size:18px;font-weight:500;color:#141e18}
.iv-brand-sub{color:#4a5a51;margin-top:2px;font-size:11px}
.iv-payable{text-align:right}
.iv-payable-line{font-weight:500;color:#141e18;margin-top:4px}
.iv-muted{color:#8a9a91;font-weight:400}
.iv-kicker{font-size:10px;letter-spacing:.18em;text-transform:uppercase;font-weight:600;color:#0f4a35}
.iv-meta{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;padding:18px 20px;background:#f3f6f3;margin-bottom:24px}
.iv-meta-cell{display:flex;flex-direction:column;gap:3px}
.iv-meta-value{color:#141e18;font-size:12.5px;font-weight:500;margin-top:2px}
.iv-meta-sub{color:#4a5a51;font-size:11px}
.iv-mono{font-variant-numeric:tabular-nums}
.iv-bold{font-weight:600}
.iv-items{width:100%;border-collapse:collapse;margin-bottom:24px}
.iv-items thead th{text-align:left;padding:12px 0;border-bottom:1px solid #0f4a35;font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#0f4a35}
.iv-items .iv-col-num{text-align:right}
.iv-items .iv-col-qty{width:46px}
.iv-items tbody td{padding:14px 0;border-bottom:1px solid #e5ece7;vertical-align:top;font-size:12px}
.iv-items tbody tr:last-child td{border-bottom:0}
.iv-item-name{font-weight:500}
.iv-item-sub{color:#6a7a71;font-size:10.5px;margin-top:2px;font-style:italic}
.iv-totals{margin-left:auto;width:min(360px,100%);display:flex;flex-direction:column;gap:6px;padding-top:4px}
.iv-total-row{display:flex;justify-content:space-between;font-size:12px;color:#4a5a51}
.iv-total-row > .iv-mono{color:#141e18}
.iv-total-grand{display:flex;justify-content:space-between;padding:12px 16px;margin-top:8px;background:#0f4a35;color:#fff;font-family:'Spectral',serif;font-size:18px;font-weight:500}
.iv-total-grand .iv-mono{color:#fff}
.iv-dp-note{margin-top:10px;font-size:11px;color:#4a5a51;padding:10px 12px;background:#f3f6f3;border-left:3px solid #0f4a35}
.iv-note-block{margin-top:16px;padding:14px 16px;background:#f3f6f3;display:flex;flex-direction:column;gap:4px}
.iv-note-body{white-space:pre-wrap;color:#1a2b21;font-size:11.5px}
.iv-footer{margin-top:28px;padding-top:20px;border-top:1px solid #0f4a35;display:flex;justify-content:space-between;align-items:flex-end;gap:20px}
.iv-sign-block{display:flex;flex-direction:column;gap:4px}
.iv-sign{height:46px;max-width:170px;object-fit:contain}
.iv-sign-name{font-family:'Spectral',serif;font-size:12.5px;color:#141e18}
.iv-qris{display:flex;flex-direction:column;align-items:center;gap:4px}
.iv-qris img{height:76px;width:auto}
.iv-thanks{font-family:'Spectral',serif;font-size:13px;color:#0f4a35;max-width:240px;text-align:right;font-style:italic}
$CSS$;

  v_t uuid;
  v_css text;
  v_slug text;
  v_name text;
  v_desc text;
  v_thumb text;
  v_sort int;
  v_specs constant jsonb := jsonb_build_array(
    jsonb_build_object('slug','monolith', 'name','Monolith',    'desc','Monokrom bersih dengan hairline dan tipografi Inter. Netral, cocok untuk semua kategori klien korporat.',                       'thumb','monolith.svg', 'sort',10,  'css', v_css_monolith),
    jsonb_build_object('slug','executive','name','Executive',   'desc','Serif Instrument Serif di atas kertas gading dengan aksen oxblood tunggal. Formal untuk klien konsultan, legal, dan korporat.', 'thumb','executive.svg','sort',20,  'css', v_css_executive),
    jsonb_build_object('slug','ledger',   'name','Ledger',      'desc','Grid akuntansi dengan IBM Plex Sans + Mono. Angka rapi dalam tabel ruled — standar vendor B2B dan finance.',                    'thumb','ledger.svg',   'sort',30,  'css', v_css_ledger),
    jsonb_build_object('slug','statement','name','Statement',   'desc','Header hitam penuh dengan nomor invoice berukuran besar — editorial, tegas, cocok untuk agensi dan studio.',                    'thumb','statement.svg','sort',40,  'css', v_css_statement),
    jsonb_build_object('slug','boutique', 'name','Boutique',    'desc','Playfair italik di atas kertas hangat dengan aksen brass terukur. Elegan tanpa berlebihan.',                                    'thumb','boutique.svg', 'sort',50,  'css', v_css_boutique),
    jsonb_build_object('slug','oxford',   'name','Oxford',      'desc','Palet oxford blue dengan panel lembut — mirip invoice SaaS B2B modern (Stripe / Linear). Clean dan serius.',                   'thumb','oxford.svg',   'sort',60,  'css', v_css_oxford),
    jsonb_build_object('slug','nordic',   'name','Nordic',      'desc','Ruang kosong luas, grid asimetris, Space Grotesk headline. Tenang dan sangat profesional.',                                     'thumb','nordic.svg',   'sort',70,  'css', v_css_nordic),
    jsonb_build_object('slug','legal',    'name','Legal',       'desc','Bingkai berlapis, small-caps, serif penuh (Libre Caslon + EB Garamond). Formal seperti dokumen notaris atau firma hukum.',     'thumb','legal.svg',    'sort',80,  'css', v_css_legal),
    jsonb_build_object('slug','compact',  'name','Compact A4',  'desc','Padat satu halaman A4, dioptimalkan untuk cetak dan arsip. Minim ornamen, maksimal informasi.',                                 'thumb','compact.svg',  'sort',90,  'css', v_css_compact),
    jsonb_build_object('slug','forest',   'name','Forest',      'desc','Serif Spectral dengan aksen hijau hutan yang tenang. Netral-korporat tanpa terasa generik.',                                    'thumb','forest.svg',   'sort',100, 'css', v_css_forest)
  );
  v_spec jsonb;
begin
  for v_spec in select * from jsonb_array_elements(v_specs) loop
    v_slug  := v_spec->>'slug';
    v_name  := v_spec->>'name';
    v_desc  := v_spec->>'desc';
    v_thumb := v_spec->>'thumb';
    v_sort  := (v_spec->>'sort')::int;
    v_css   := v_spec->>'css';

    -- Upsert the template row (metadata only — safe to update any time).
    insert into public.invoice_templates (slug, name, description, thumbnail_path, is_active, sort_order)
    values (v_slug, v_name, v_desc, v_thumb, true, v_sort)
    on conflict (slug) do update
      set name           = excluded.name,
          description    = excluded.description,
          thumbnail_path = excluded.thumbnail_path,
          is_active      = true,
          sort_order     = excluded.sort_order
    returning id into v_t;

    -- Drop any OLD version rows that nothing references, so this template is
    -- not left cluttered with stale versions. Published versions that are
    -- still referenced by an invoice are kept (the trigger blocks mutation).
    delete from public.invoice_template_versions tv
     where tv.template_id = v_t
       and not exists (
         select 1 from public.invoices i where i.template_version_id = tv.id
       )
       and tv.css is distinct from v_css;

    -- Insert the new version at max+1, but only if no row with the same CSS
    -- is already present (keeps the migration idempotent on re-run).
    insert into public.invoice_template_versions
      (template_id, version, html, css, config_schema, default_config, is_published)
    select v_t,
           coalesce((select max(version) from public.invoice_template_versions where template_id = v_t), 0) + 1,
           v_html, v_css, v_schema, v_default_config, true
     where not exists (
       select 1 from public.invoice_template_versions
        where template_id = v_t and css = v_css
     );
  end loop;
end
$seed$;

commit;
