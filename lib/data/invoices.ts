import "server-only";
import { createClient } from "@/lib/supabase/server";
import { escapePgrstLikeTerm } from "@/lib/pgrst-escape";
import type {
  DashboardAggregates,
  EffectiveStatus,
  InvoiceDetail,
  InvoiceRow,
} from "./types";

type DbInvoiceRow = {
  id: string;
  number: string | null;
  issue_date: string;
  due_date: string | null;
  status: "draft" | "sent" | "paid";
  total: number;
  paid_at: string | null;
  status_changed_at: string;
  client_id: string;
  clients: { name: string } | { name: string }[] | null;
};

const SELECT_LIST =
  "id,number,issue_date,due_date,status,total,paid_at,status_changed_at,client_id,clients(name)";

function unwrapClient(c: DbInvoiceRow["clients"]): string {
  if (!c) return "(klien terhapus)";
  if (Array.isArray(c)) return c[0]?.name ?? "(tanpa nama)";
  return c.name ?? "(tanpa nama)";
}

function toRow(r: DbInvoiceRow): InvoiceRow {
  return {
    id: r.id,
    number: r.number,
    issue_date: r.issue_date,
    due_date: r.due_date,
    status: r.status,
    total: r.total,
    paid_at: r.paid_at,
    status_changed_at: r.status_changed_at,
    client_id: r.client_id,
    client_name: unwrapClient(r.clients),
  };
}

// Jakarta month boundary (UTC midnight at the first of the Jakarta month).
function currentJakartaMonthStart(): string {
  const jktNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const firstOfMonth = new Date(jktNow.getFullYear(), jktNow.getMonth(), 1);
  // Return as UTC ISO; the filter compares against timestamptz which is TZ-aware.
  return new Date(firstOfMonth.getTime() - firstOfMonth.getTimezoneOffset() * 60000).toISOString();
}

function jakartaTodayDate(): string {
  const jktNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  return jktNow.toISOString().slice(0, 10);
}

export async function getRecentInvoices(limit = 5): Promise<InvoiceRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select(SELECT_LIST)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => toRow(r as DbInvoiceRow));
}

export async function listInvoices(opts: {
  q?: string;
  filter?: "all" | "draft" | "sent" | "overdue" | "paid";
  sort?: "recent" | "due_soon" | "amount_desc";
  limit?: number;
  offset?: number;
}): Promise<InvoiceRow[]> {
  const supabase = await createClient();
  const limit = opts.limit ?? 20;
  const offset = opts.offset ?? 0;
  const today = jakartaTodayDate();

  let q = supabase.from("invoices").select(SELECT_LIST);

  if (opts.filter === "draft") q = q.eq("status", "draft");
  else if (opts.filter === "paid") q = q.eq("status", "paid");
  else if (opts.filter === "sent")
    q = q.eq("status", "sent").or(`due_date.is.null,due_date.gte.${today}`);
  else if (opts.filter === "overdue") q = q.eq("status", "sent").lt("due_date", today);

  if (opts.q && opts.q.trim()) {
    const term = escapePgrstLikeTerm(opts.q);
    if (term) {
      q = q.or(`number.ilike.%${term}%`);
    }
  }

  if (opts.sort === "due_soon") q = q.order("due_date", { ascending: true, nullsFirst: false });
  else if (opts.sort === "amount_desc") q = q.order("total", { ascending: false });
  else q = q.order("created_at", { ascending: false });

  q = q.range(offset, offset + limit - 1);

  const { data, error } = await q;
  if (error) throw error;
  let rows = (data ?? []).map((r) => toRow(r as DbInvoiceRow));

  if (opts.q && opts.q.trim()) {
    const term = opts.q.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        (r.number?.toLowerCase().includes(term) ?? false) ||
        r.client_name.toLowerCase().includes(term),
    );
  }

  return rows;
}

/**
 * Dashboard numbers.
 *
 *  - outstandingTotal  : sum of `total` for invoices with status = 'sent'.
 *                        (iflue does not track partial receipts, so there's
 *                        no "received amount" to subtract.)
 *  - overdueCount      : sent AND due_date < today (Asia/Jakarta).
 *  - sentThisMonth     : invoices whose status_changed_at falls in current
 *                        Jakarta month AND status is 'sent' or 'paid' (because
 *                        a paid invoice must have passed through 'sent'). We
 *                        count by the "entered sent" moment, not by exports,
 *                        because status_changed_at is the single source of
 *                        truth for the user's stated status and survives
 *                        re-exports in later months.
 *  - paidThisMonth     : count of invoices with paid_at in current month.
 */
export async function getDashboardAggregates(): Promise<DashboardAggregates> {
  const supabase = await createClient();
  const monthStart = currentJakartaMonthStart();
  const today = jakartaTodayDate();

  const outstandingRes = await supabase
    .from("invoices")
    .select("total")
    .eq("status", "sent");

  const overdueRes = await supabase
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .eq("status", "sent")
    .lt("due_date", today);

  const sentThisMonthRes = await supabase
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .in("status", ["sent", "paid"])
    .gte("status_changed_at", monthStart);

  const paidThisMonthRes = await supabase
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .not("paid_at", "is", null)
    .gte("paid_at", monthStart);

  if (outstandingRes.error) throw outstandingRes.error;

  const outstandingTotal = (outstandingRes.data ?? []).reduce(
    (sum, r: { total: number }) => sum + r.total,
    0,
  );

  return {
    outstandingTotal,
    overdueCount: overdueRes.count ?? 0,
    sentThisMonth: sentThisMonthRes.count ?? 0,
    paidThisMonth: paidThisMonthRes.count ?? 0,
  };
}

export function statusEffective(
  status: InvoiceRow["status"],
  due: string | null,
): EffectiveStatus {
  if (status === "paid" || status === "draft") return status;
  if (!due) return "sent";
  const today = jakartaTodayDate();
  return due < today ? "overdue" : "sent";
}

export async function getInvoiceDetail(id: string): Promise<InvoiceDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select(
      `id,number,issue_date,due_date,status,total,paid_at,status_changed_at,client_id,
       subtotal,discount_amount,tax_amount,dp_percent,notes,payment_terms,finalized_at,
       clients(name),
       invoice_items(id,position,name,platform,quantity,unit_price,discount_value)`
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  type DbDetail = DbInvoiceRow & {
    subtotal: number;
    discount_amount: number;
    tax_amount: number;
    dp_percent: number;
    notes: string | null;
    payment_terms: string | null;
    finalized_at: string | null;
    invoice_items: InvoiceDetail["items"] | null;
  };
  const d = data as DbDetail;

  const items = (d.invoice_items ?? []).slice().sort((a, b) => a.position - b.position);

  return {
    ...toRow(d),
    subtotal: d.subtotal,
    discount_amount: d.discount_amount,
    tax_amount: d.tax_amount,
    dp_percent: d.dp_percent,
    notes: d.notes,
    payment_terms: d.payment_terms,
    finalized_at: d.finalized_at,
    items,
  };
}
