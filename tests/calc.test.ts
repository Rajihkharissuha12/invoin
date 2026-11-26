// Run with: npx tsx --test tests/calc.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calcTotals,
  calcLine,
  calcSubtotal,
  calcDiscountAmount,
  calcTaxAmount,
  normalizeWhatsapp,
  formatRupiahInput,
  parseRupiahInput,
} from "../lib/calc.js";

function item(qty: number, price: number, discount = 0) {
  return { quantity: qty, unit_price: price, discount_value: discount };
}

test("1. empty cart → zeros", () => {
  const r = calcTotals({
    items: [],
    tax_enabled: false,
    tax_rate: 0,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  assert.deepEqual(r, {
    subtotal: 0,
    discount_amount: 0,
    tax_amount: 0,
    total: 0,
    dp_amount: 0,
    dp_remainder: 0,
  });
});

test("2. single item, no tax/discount", () => {
  const r = calcTotals({
    items: [item(1, 1_500_000)],
    tax_enabled: false,
    tax_rate: 0,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  assert.equal(r.subtotal, 1_500_000);
  assert.equal(r.total, 1_500_000);
});

test("3. quantity multiplies correctly (integer qty)", () => {
  const r = calcTotals({
    items: [item(3, 500_000)],
    tax_enabled: false,
    tax_rate: 0,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  assert.equal(r.subtotal, 1_500_000);
});

test("4. decimal quantity", () => {
  // 1.5 reels × Rp2.000.000
  const r = calcTotals({
    items: [item(1.5, 2_000_000)],
    tax_enabled: false,
    tax_rate: 0,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  assert.equal(r.subtotal, 3_000_000);
});

test("5. item discount subtracted from line", () => {
  const r = calcTotals({
    items: [item(2, 1_000_000, 200_000)], // 2*1_000_000 - 200_000 = 1_800_000
    tax_enabled: false,
    tax_rate: 0,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  assert.equal(r.subtotal, 1_800_000);
});

test("6. VAT 11% on clean subtotal", () => {
  const r = calcTotals({
    items: [item(1, 1_000_000)],
    tax_enabled: true,
    tax_rate: 11,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  assert.equal(r.tax_amount, 110_000);
  assert.equal(r.total, 1_110_000);
});

test("7. percent discount reduces tax base", () => {
  // Subtotal 1_000_000, discount 10% = 100_000, taxable 900_000, tax 11% = 99_000
  const r = calcTotals({
    items: [item(1, 1_000_000)],
    tax_enabled: true,
    tax_rate: 11,
    discount_type: "percent",
    discount_value: 10,
    dp_percent: 0,
  });
  assert.equal(r.discount_amount, 100_000);
  assert.equal(r.tax_amount, 99_000);
  assert.equal(r.total, 999_000);
});

test("8. amount discount capped at subtotal", () => {
  // Subtotal 500_000, discount 1_000_000 → cap at 500_000
  const r = calcTotals({
    items: [item(1, 500_000)],
    tax_enabled: false,
    tax_rate: 0,
    discount_type: "amount",
    discount_value: 1_000_000,
    dp_percent: 0,
  });
  assert.equal(r.discount_amount, 500_000);
  assert.equal(r.total, 0);
});

test("9. tax amount rounds down (floor)", () => {
  // Subtotal 333, tax 11% = 36.63 → floor 36
  const r = calcTotals({
    items: [item(1, 333)],
    tax_enabled: true,
    tax_rate: 11,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  assert.equal(r.tax_amount, 36);
  assert.equal(r.total, 369);
});

test("10. DP 50% of total, remainder computed", () => {
  const r = calcTotals({
    items: [item(1, 2_000_000)],
    tax_enabled: false,
    tax_rate: 0,
    discount_type: null,
    discount_value: 0,
    dp_percent: 50,
  });
  assert.equal(r.total, 2_000_000);
  assert.equal(r.dp_amount, 1_000_000);
  assert.equal(r.dp_remainder, 1_000_000);
});

test("11. DP rounding — 33% of 1_000_000 = 330_000", () => {
  const r = calcTotals({
    items: [item(1, 1_000_000)],
    tax_enabled: false,
    tax_rate: 0,
    discount_type: null,
    discount_value: 0,
    dp_percent: 33,
  });
  assert.equal(r.dp_amount, 330_000);
  assert.equal(r.dp_remainder, 670_000);
});

test("12. combined — mixed items, discount %, tax, DP", () => {
  // Items: 2 × Rp1_500_000 − Rp100_000 line disc = Rp2_900_000; 1 × Rp500_000 = Rp500_000
  // Subtotal 3_400_000. Invoice discount 10% = 340_000. Taxable 3_060_000.
  // Tax 11% = 336_600 → floor 336_600. Total = 3_396_600.
  // DP 30% of 3_396_600 = 1_018_980.
  const r = calcTotals({
    items: [item(2, 1_500_000, 100_000), item(1, 500_000)],
    tax_enabled: true,
    tax_rate: 11,
    discount_type: "percent",
    discount_value: 10,
    dp_percent: 30,
  });
  assert.equal(r.subtotal, 3_400_000);
  assert.equal(r.discount_amount, 340_000);
  assert.equal(r.tax_amount, 336_600);
  assert.equal(r.total, 3_396_600);
  assert.equal(r.dp_amount, 1_018_980);
});

test("13. clamp out-of-range percent (discount 150% → 100%)", () => {
  const r = calcTotals({
    items: [item(1, 500_000)],
    tax_enabled: false,
    tax_rate: 0,
    discount_type: "percent",
    discount_value: 150,
    dp_percent: 0,
  });
  assert.equal(r.discount_amount, 500_000);
  assert.equal(r.total, 0);
});

test("14. clamp negative tax rate to 0", () => {
  const r = calcTotals({
    items: [item(1, 1_000_000)],
    tax_enabled: true,
    tax_rate: -5,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  assert.equal(r.tax_amount, 0);
});

test("15. big values near 1T boundary stay within safe integer", () => {
  // 1 item × 999_999_999_999 (≈1T−1)
  const r = calcTotals({
    items: [item(1, 999_999_999_999)],
    tax_enabled: true,
    tax_rate: 11,
    discount_type: null,
    discount_value: 0,
    dp_percent: 0,
  });
  // Math.floor(999_999_999_999 * 11 / 100) = 109_999_999_999
  assert.equal(r.tax_amount, 109_999_999_999);
  assert.equal(r.total, 1_109_999_999_998);
  assert.ok(Number.isSafeInteger(r.total));
});

test("16. line clamp — item discount larger than price → 0, not negative", () => {
  const r = calcLine(item(1, 100_000, 500_000));
  assert.equal(r, 0);
});

test("17. normalizeWhatsapp 08 → +628", () => {
  assert.equal(normalizeWhatsapp("08123456789"), "+628123456789");
  assert.equal(normalizeWhatsapp("0812-3456-789"), "+628123456789");
  assert.equal(normalizeWhatsapp("+628123456789"), "+628123456789");
  assert.equal(normalizeWhatsapp("8123456789"), "+628123456789");
  assert.equal(normalizeWhatsapp("+12025551234"), null); // not an Indonesian prefix
  assert.equal(normalizeWhatsapp(""), null);
});

test("18. rupiah input format/parse round-trip", () => {
  assert.equal(formatRupiahInput(1_500_000), "1.500.000");
  assert.equal(parseRupiahInput("Rp 1.500.000"), 1_500_000);
  assert.equal(parseRupiahInput(""), 0);
});

test("19. calcSubtotal/calcDiscountAmount/calcTaxAmount leaf helpers", () => {
  assert.equal(calcSubtotal([item(2, 100), item(1, 50)]), 250);
  assert.equal(calcDiscountAmount(1000, "percent", 25), 250);
  assert.equal(calcDiscountAmount(1000, "amount", 10_000), 1000);
  assert.equal(calcDiscountAmount(1000, null, 999), 0);
  assert.equal(calcTaxAmount(1000, true, 11), 110);
  assert.equal(calcTaxAmount(1000, false, 11), 0);
});
