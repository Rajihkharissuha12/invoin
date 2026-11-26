/**
 * Pure invoice total calculator. Shared between client preview and server
 * (lib/calc runs in both because it imports nothing runtime-specific).
 *
 * All amounts are integer Rupiah (bigint-equivalent — JS numbers are safe up
 * to 2^53, which is Rp9 quadrillion). The invoice cap is Rp1T; well within
 * safe integer range.
 *
 * Order of operations (same as the Postgres `recompute_invoice_totals` fn
 * in migration 02 — this is the contract):
 *   1. per-item line = qty * unit_price - item_discount  (clamped to 0)
 *   2. subtotal = sum of lines
 *   3. discount_amount (invoice level): either
 *        - percent:  floor(subtotal * value / 100)
 *        - amount :  min(value, subtotal)
 *   4. tax_amount: if enabled, floor((subtotal - discount_amount) * rate / 100)
 *   5. total = (subtotal - discount_amount) + tax_amount    (clamped to 0)
 *   6. dp_amount (display-only): round(total * dp_percent / 100)
 *      sisa      = total - dp_amount
 */

export type DiscountType = "percent" | "amount" | null;

export type CalcItem = {
  quantity: number;      // may be decimal (e.g. 1.5 reels)
  unit_price: number;    // integer Rupiah >= 0
  discount_value: number; // integer Rupiah >= 0
};

export type CalcInput = {
  items: CalcItem[];
  tax_enabled: boolean;
  tax_rate: number;          // 0..100
  discount_type: DiscountType;
  discount_value: number;    // when percent: 0..100; when amount: >= 0
  dp_percent: number;        // 0..100
};

export type CalcResult = {
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  dp_amount: number;
  dp_remainder: number;
};

function clampNonNegative(n: number) {
  return n < 0 ? 0 : n;
}

export function calcLine(item: CalcItem): number {
  const gross = item.quantity * item.unit_price;
  return clampNonNegative(Math.floor(gross) - Math.max(0, Math.floor(item.discount_value)));
}

export function calcSubtotal(items: CalcItem[]): number {
  return items.reduce((s, it) => s + calcLine(it), 0);
}

export function calcDiscountAmount(
  subtotal: number,
  type: DiscountType,
  value: number,
): number {
  if (type === "percent") {
    const pct = Math.max(0, Math.min(100, value));
    return Math.floor((subtotal * pct) / 100);
  }
  if (type === "amount") {
    return Math.min(Math.max(0, Math.floor(value)), subtotal);
  }
  return 0;
}

export function calcTaxAmount(
  taxable: number,
  enabled: boolean,
  rate: number,
): number {
  if (!enabled) return 0;
  const r = Math.max(0, Math.min(100, rate));
  return Math.floor((Math.max(0, taxable) * r) / 100);
}

export function calcTotals(input: CalcInput): CalcResult {
  const subtotal = calcSubtotal(input.items);
  const discount_amount = calcDiscountAmount(
    subtotal,
    input.discount_type,
    input.discount_value,
  );
  const taxBase = Math.max(0, subtotal - discount_amount);
  const tax_amount = calcTaxAmount(taxBase, input.tax_enabled, input.tax_rate);
  const total = Math.max(0, taxBase + tax_amount);

  const dp = Math.max(0, Math.min(100, input.dp_percent));
  // DP rounds to nearest Rupiah (to match "payable DP" the user prints).
  const dp_amount = Math.round((total * dp) / 100);
  const dp_remainder = Math.max(0, total - dp_amount);

  return { subtotal, discount_amount, tax_amount, total, dp_amount, dp_remainder };
}

// ---------------------------------------------------------------------------
// WhatsApp number normalization (08xx → 628xx)
// ---------------------------------------------------------------------------
export function normalizeWhatsapp(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  if (!digits) return null;
  let out = digits;
  if (out.startsWith("0")) out = "62" + out.slice(1);
  else if (out.startsWith("8")) out = "62" + out;
  else if (!out.startsWith("62")) return null;
  if (out.length < 10 || out.length > 15) return null;
  return "+" + out;
}

// ---------------------------------------------------------------------------
// Rupiah-style thousand-separator for numeric input fields
// ---------------------------------------------------------------------------
export function formatRupiahInput(n: number): string {
  if (!Number.isFinite(n)) return "";
  return n.toLocaleString("id-ID");
}

export function parseRupiahInput(s: string): number {
  const digits = s.replace(/[^\d]/g, "");
  if (!digits) return 0;
  return Number(digits);
}
