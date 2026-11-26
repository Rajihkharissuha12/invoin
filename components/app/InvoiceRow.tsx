import Link from "next/link";
import type { InvoiceRow as InvoiceRowType } from "@/lib/data/types";
import { rupiah, dueLabel, initials } from "@/lib/format";
import { statusEffective } from "@/lib/data/invoices";
import StatusChip from "./StatusChip";

export default function InvoiceRow({ invoice }: { invoice: InvoiceRowType }) {
  const eff = statusEffective(invoice.status, invoice.due_date);
  const due = dueLabel(invoice.due_date, invoice.status);

  return (
    <Link
      href={`/invoices/${invoice.id}`}
      className="flex min-h-[72px] items-start gap-3 border-b border-line px-4 py-3.5 transition-colors last:border-b-0 active:bg-paper-2 sm:px-6"
    >
      <span
        aria-hidden
        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper-2 text-[12px] font-semibold text-ink"
      >
        {initials(invoice.client_name)}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] font-medium text-ink">
              {invoice.client_name}
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
              {invoice.number ?? "(belum dinomori)"}
            </p>
          </div>
          <p className="shrink-0 font-mono text-[14px] font-semibold tabular-nums tracking-[-0.01em] text-ink">
            {rupiah(invoice.total)}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <StatusChip status={eff} size="xs" />
          <span
            className={`truncate text-[11.5px] ${
              due.tone === "danger"
                ? "text-danger"
                : due.tone === "warn"
                  ? "text-ink-2"
                  : due.tone === "ok"
                    ? "text-success"
                    : "text-muted"
            }`}
          >
            {due.text}
          </span>
        </div>
      </div>
    </Link>
  );
}
