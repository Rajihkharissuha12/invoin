export type InvoiceStatus = "draft" | "sent" | "paid";
export type EffectiveStatus = InvoiceStatus | "overdue";

export type InvoiceRow = {
  id: string;
  number: string | null;
  issue_date: string; // iso date
  due_date: string | null;
  status: InvoiceStatus;
  total: number;
  paid_at: string | null; // iso timestamptz — set only when status = 'paid'
  status_changed_at: string;
  client_id: string;
  client_name: string;
};

export type InvoiceDetail = InvoiceRow & {
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  dp_percent: number;
  notes: string | null;
  payment_terms: string | null;
  finalized_at: string | null;
  items: InvoiceItem[];
};

export type InvoiceItem = {
  id: string;
  position: number;
  name: string;
  platform: string | null;
  quantity: number;
  unit_price: number;
  discount_value: number;
};

export type ClientRow = {
  id: string;
  name: string;
  whatsapp: string | null;
  notes: string | null;
  invoice_count: number;
};

export type Quota = {
  used: number;
  limit: number;
  unlimited: boolean;
};

export type DashboardAggregates = {
  outstandingTotal: number; // sum of total for invoices with status = 'sent' (iflue doesn't track partial receipts)
  overdueCount: number;      // sent + due_date < today (Jakarta)
  sentThisMonth: number;     // moved into 'sent' this month (status_changed_at within month)
  paidThisMonth: number;     // paid_at within current month (Jakarta)
};
