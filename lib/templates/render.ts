import Mustache from "mustache";
import { calcTotals, type CalcInput } from "@/lib/calc";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type TemplateVersion = {
  html: string;
  css: string;
  default_config: Record<string, unknown>;
};

type InvoiceForRender = {
  number: string | null;
  issue_date: string | null;
  due_date: string | null;
  notes: string | null;
  payment_terms: string | null;
  tax_enabled: boolean;
  tax_rate: number;
  discount_type: "percent" | "amount" | null;
  discount_value: number;
  dp_percent: number;
  layout_config: Record<string, unknown> | null;
  items: Array<{
    name: string;
    platform: string | null;
    quantity: number;
    unit_price: number;
    discount_value: number;
  }>;
};

type CompanyForRender = {
  name: string;
  address: string | null;
  npwp: string | null;
  bank_account: string | null;
  invoice_prefix: string | null;
  social_handles: Record<string, string> | null;
  logo_path: string | null;
  qris_path: string | null;
  signature_path: string | null;
};

type ClientForRender = {
  name: string;
  whatsapp: string | null;
  notes: string | null;
};

// ---------------------------------------------------------------------------
// Format helpers (mirrored from lib/format.ts but inlined to keep this
// function server-safe and dependency-light).
// ---------------------------------------------------------------------------
const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const dateId = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

function rupiah(n: number) {
  return idr.format(n).replace(/\s/g, "");
}
function fmtDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return dateId.format(new Date(iso));
  } catch {
    return "—";
  }
}

// ---------------------------------------------------------------------------
// Signed URL guard — rejects any image URL that isn't from our allowlist.
// Preview callers pass already-signed URLs; this function only validates the
// final shape so a template editor can't substitute an external URL.
// ---------------------------------------------------------------------------
export function sanitizeImageUrl(
  u: string | null | undefined,
  allowOrigins: string[],
): string {
  if (!u) return "";
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    if (!allowOrigins.includes(parsed.origin)) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Build the full render context the template sees.
// ---------------------------------------------------------------------------
export function buildRenderContext(args: {
  invoice: InvoiceForRender;
  company: CompanyForRender;
  client: ClientForRender;
  templateDefaultConfig: Record<string, unknown>;
  signedImageOrigins: string[];
}) {
  const { invoice, company, client, templateDefaultConfig, signedImageOrigins } = args;

  const calc: CalcInput = {
    items: invoice.items.map((it) => ({
      quantity: it.quantity,
      unit_price: it.unit_price,
      discount_value: it.discount_value,
    })),
    tax_enabled: invoice.tax_enabled,
    tax_rate: invoice.tax_rate,
    discount_type: invoice.discount_type,
    discount_value: invoice.discount_value,
    dp_percent: invoice.dp_percent,
  };
  const t = calcTotals(calc);

  const config = {
    ...templateDefaultConfig,
    ...(invoice.layout_config ?? {}),
  };

  return {
    company: {
      ...company,
      logo_path: sanitizeImageUrl(company.logo_path, signedImageOrigins),
      qris_path: sanitizeImageUrl(company.qris_path, signedImageOrigins),
      signature_path: sanitizeImageUrl(company.signature_path, signedImageOrigins),
    },
    client,
    invoice: {
      number: invoice.number ?? "—",
      issue_date_id: fmtDate(invoice.issue_date),
      due_date_id: fmtDate(invoice.due_date),
      notes: invoice.notes ?? "",
      payment_terms: invoice.payment_terms ?? "",
    },
    items: invoice.items.map((it) => {
      const line = Math.max(0, Math.floor(it.quantity * it.unit_price) - it.discount_value);
      return {
        name: it.name,
        platform: it.platform ?? "",
        quantity: it.quantity,
        qty_formatted: it.quantity.toLocaleString("id-ID"),
        unit_price: it.unit_price,
        unit_price_formatted: rupiah(it.unit_price),
        discount_value: it.discount_value,
        discount_value_formatted: rupiah(it.discount_value),
        has_item_discount: it.discount_value > 0,
        line_total: line,
        line_total_formatted: rupiah(line),
      };
    }),
    summary: {
      subtotal: t.subtotal,
      subtotal_formatted: rupiah(t.subtotal),
      discount_amount: t.discount_amount,
      discount_amount_formatted: rupiah(t.discount_amount),
      tax_amount: t.tax_amount,
      tax_amount_formatted: rupiah(t.tax_amount),
      total: t.total,
      total_formatted: rupiah(t.total),
      dp_amount: t.dp_amount,
      dp_amount_formatted: rupiah(t.dp_amount),
      dp_remainder: t.dp_remainder,
      dp_remainder_formatted: rupiah(t.dp_remainder),
      has_discount: t.discount_amount > 0,
      has_tax: t.tax_amount > 0,
      has_dp: t.dp_amount > 0,
    },
    config,
  };
}

// ---------------------------------------------------------------------------
// Render HTML — guaranteed escaped via Mustache's default `{{var}}` behavior.
// Templates MUST NOT use `{{{var}}}` on any user-derived field.
// ---------------------------------------------------------------------------
export function renderInvoiceHtml(
  template: TemplateVersion,
  ctx: ReturnType<typeof buildRenderContext>,
): string {
  const body = Mustache.render(template.html, ctx);
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
/* Force A4-height so the PDF always fills at least one full page.
   Use slightly under 1123px so sub-pixel rounding never pushes
   the body past the exact A4 boundary (794×1123 at 96 dpi). */
html,body{height:100%;margin:0}
body{min-height:1122px;display:flex;flex-direction:column}
body>.iv{flex:1;display:flex;flex-direction:column}
body>.iv>.iv-footer,body>.iv>.iv-foot{margin-top:auto}
${template.css}
</style>
</head>
<body>${body}</body>
</html>`;
}
