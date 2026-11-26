const JKT = "Asia/Jakarta";

const idrNoDecimal = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const dateFullId = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: JKT,
});

const dateDayMonthId = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: JKT,
});

export function rupiah(n: number | bigint | null | undefined) {
  if (n === null || n === undefined) return "Rp0";
  const v = typeof n === "bigint" ? Number(n) : n;
  return idrNoDecimal.format(v).replace(/\s/g, "");
}

export function compactRupiah(n: number | bigint | null | undefined) {
  if (n === null || n === undefined) return "Rp0";
  const v = typeof n === "bigint" ? Number(n) : n;
  if (v >= 1_000_000_000) return `Rp${(v / 1_000_000_000).toFixed(1).replace(".0", "")}M`;
  if (v >= 1_000_000) return `Rp${(v / 1_000_000).toFixed(1).replace(".0", "")}jt`;
  if (v >= 1_000) return `Rp${(v / 1_000).toFixed(0)}rb`;
  return `Rp${v}`;
}

export function fmtDate(iso: string | Date | null | undefined, variant: "full" | "short" = "full") {
  if (!iso) return "—";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return (variant === "full" ? dateFullId : dateDayMonthId).format(d);
}

/** Days until a date (today = 0). Negative = past. Uses Asia/Jakarta calendar date. */
export function daysUntil(iso: string | Date | null | undefined): number | null {
  if (!iso) return null;
  const d = iso instanceof Date ? new Date(iso) : new Date(iso);
  if (isNaN(d.getTime())) return null;
  const todayJakarta = new Date(
    new Date().toLocaleString("en-US", { timeZone: JKT }),
  );
  const targetJakarta = new Date(d.toLocaleString("en-US", { timeZone: JKT }));
  const ms = targetJakarta.setHours(0, 0, 0, 0) - todayJakarta.setHours(0, 0, 0, 0);
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

export function dueLabel(dueIso: string | null | undefined, status: "draft" | "sent" | "paid"): {
  text: string;
  tone: "neutral" | "warn" | "danger" | "ok";
} {
  if (status === "paid") return { text: "Sudah lunas", tone: "ok" };
  if (!dueIso) return { text: "Tanpa jatuh tempo", tone: "neutral" };
  const d = daysUntil(dueIso);
  if (d === null) return { text: "Tanpa jatuh tempo", tone: "neutral" };
  if (d < 0) return { text: `Terlambat ${Math.abs(d)} hari`, tone: "danger" };
  if (d === 0) return { text: "Jatuh tempo hari ini", tone: "warn" };
  if (d <= 3) return { text: `Jatuh tempo ${d} hari lagi`, tone: "warn" };
  return { text: `Jatuh tempo ${fmtDate(dueIso, "short")}`, tone: "neutral" };
}

/** Status computed label: 'overdue' is derived — never stored. */
export function effectiveStatus(
  status: "draft" | "sent" | "paid",
  dueIso: string | null | undefined,
): "draft" | "sent" | "overdue" | "paid" {
  if (status === "paid" || status === "draft") return status;
  if (!dueIso) return "sent";
  const d = daysUntil(dueIso);
  if (d === null) return "sent";
  return d < 0 ? "overdue" : "sent";
}

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

export function waNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return null;
  // Indonesian: convert leading 0 to 62
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}
