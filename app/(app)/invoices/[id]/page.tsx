import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  CheckCircle2,
  FileEdit,
  MessageCircle,
  Send,
  RefreshCcw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import TopBar from "@/components/app/TopBar";
import StatusChip from "@/components/app/StatusChip";
import { getInvoiceDetail, statusEffective } from "@/lib/data/invoices";
import { rupiah, fmtDate, dueLabel } from "@/lib/format";
import MarkPaidButton from "./MarkPaidButton";
import UnmarkPaidButton from "./UnmarkPaidButton";
import DuplicateButton from "./DuplicateButton";
import ReviseButton from "./ReviseButton";

export const metadata: Metadata = {
  title: "Detail invoice",
};

export const instant = false;

export default async function InvoiceDetailPage({
  params,
}: PageProps<"/invoices/[id]">) {
  // `statusEffective` / `dueLabel` read the current date, which Next 16's
  // cacheComponents flags as unstable during prerender. `connection()` tells
  // Next to wait for the request before running the time-dependent code.
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const displayName =
    (user?.user_metadata?.display_name as string | undefined) || null;

  const invoice = await getInvoiceDetail(id);
  if (!invoice) notFound();

  const eff = statusEffective(invoice.status, invoice.due_date);
  const due = dueLabel(invoice.due_date, invoice.status);
  const dpAmount =
    invoice.dp_percent > 0 ? Math.round(invoice.total * (invoice.dp_percent / 100)) : 0;

  return (
    <>
      <TopBar
        subtitle={invoice.number ?? "Invoice"}
        title={invoice.client_name}
        displayName={displayName}
        back={{ href: "/invoices" }}
      />

      <main className="pb-nav lg:pb-10">
        <div className="px-4 pt-5 sm:px-6">
          {/* Headline card */}
          <section className="rounded-xl border border-line bg-paper p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                  Total
                </p>
                <p className="mt-1 font-mono text-[26px] font-bold tabular-nums tracking-[-0.03em] text-ink sm:text-[30px]">
                  {rupiah(invoice.total)}
                </p>
              </div>
              <StatusChip status={eff} />
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-[13px]">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  Tanggal
                </dt>
                <dd className="mt-0.5 text-ink">{fmtDate(invoice.issue_date)}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                  Jatuh tempo
                </dt>
                <dd
                  className={`mt-0.5 ${
                    due.tone === "danger" ? "text-danger" : "text-ink"
                  }`}
                >
                  {due.text}
                </dd>
              </div>
              {invoice.status === "paid" && invoice.paid_at && (
                <div className="col-span-2 flex items-center gap-2 rounded-md border border-success/25 bg-success/5 px-3 py-2">
                  <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={2} />
                  <p className="text-[13px] text-ink">
                    Ditandai lunas pada{" "}
                    <span className="font-medium">{fmtDate(invoice.paid_at)}</span>
                  </p>
                </div>
              )}
            </dl>

            {invoice.dp_percent > 0 && invoice.status !== "paid" && (
              <div className="mt-3 flex items-start gap-2 rounded-md border border-line bg-paper-2/50 px-3 py-2 text-[12.5px] text-ink-3">
                <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <span>
                  <span className="font-medium text-ink">
                    Rencana DP {invoice.dp_percent}%:
                  </span>{" "}
                  {rupiah(dpAmount)} · sisa {rupiah(invoice.total - dpAmount)}
                  <br />
                  <span className="text-muted">
                    Catatan: iflue tidak mencatat uang masuk; ini hanya info di
                    invoice.
                  </span>
                </span>
              </div>
            )}
          </section>

          {/* Line items */}
          <section
            aria-label="Item invoice"
            className="mt-5 rounded-xl border border-line bg-paper"
          >
            <h2 className="border-b border-line px-5 py-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
              Item
            </h2>
            {invoice.items.length === 0 ? (
              <p className="px-5 py-5 text-[13px] text-ink-3">Belum ada item.</p>
            ) : (
              <ul className="divide-y divide-line">
                {invoice.items.map((it) => (
                  <li
                    key={it.id}
                    className="flex items-start justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-medium text-ink">
                        {it.name}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-muted">
                        {Number(it.quantity).toLocaleString("id-ID")} ×{" "}
                        {rupiah(it.unit_price)}
                        {it.discount_value > 0 && (
                          <> · diskon {rupiah(it.discount_value)}</>
                        )}
                      </p>
                    </div>
                    <p className="shrink-0 font-mono text-[14px] font-semibold tabular-nums text-ink">
                      {rupiah(
                        Math.max(it.quantity * it.unit_price - it.discount_value, 0),
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <div className="space-y-1.5 border-t border-line px-5 py-4 text-[13px]">
              <Row label="Subtotal" value={rupiah(invoice.subtotal)} />
              {invoice.discount_amount > 0 && (
                <Row
                  label="Diskon"
                  value={`− ${rupiah(invoice.discount_amount)}`}
                />
              )}
              {invoice.tax_amount > 0 && (
                <Row label="Pajak" value={rupiah(invoice.tax_amount)} />
              )}
              <Row
                label="Total"
                value={rupiah(invoice.total)}
                emphasis
              />
            </div>
          </section>

          {/* Notes */}
          {invoice.notes && (
            <section className="mt-5 rounded-xl border border-line bg-paper px-5 py-4">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
                Catatan
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink-2">
                {invoice.notes}
              </p>
            </section>
          )}
        </div>

        {/* Thumb-friendly sticky action bar */}
        <div
          className="sticky bottom-[72px] left-0 right-0 z-30 mt-6 border-t border-line bg-paper/95 backdrop-blur-md lg:bottom-0"
          style={{
            paddingBottom:
              "calc(env(safe-area-inset-bottom) + 12px)",
          }}
        >
          <div className="mx-auto flex max-w-[960px] flex-col gap-2 px-4 pt-3 sm:px-6">
            {invoice.status === "draft" && (
              <div className="flex gap-2">
                <Link
                  href={`/invoices/${invoice.id}/edit`}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper text-[14.5px] font-medium text-ink active:bg-paper-2"
                >
                  <FileEdit className="h-4 w-4" strokeWidth={1.75} />
                  Lanjut edit
                </Link>
                <Link
                  href={`/invoices/${invoice.id}/send`}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-ink text-[14.5px] font-semibold text-paper active:scale-[0.99]"
                >
                  <MessageCircle className="h-4 w-4" strokeWidth={2} />
                  Kirim WhatsApp
                </Link>
              </div>
            )}

            {invoice.status === "sent" && (
              <>
                <MarkPaidButton
                  invoice={{
                    id: invoice.id,
                    number: invoice.number,
                    client_name: invoice.client_name,
                    total: invoice.total,
                  }}
                />
                <div className="flex gap-2">
                  <ReviseButton id={invoice.id} className="flex-1" />
                  <Link
                    href={`/invoices/${invoice.id}/send`}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper text-[13.5px] font-medium text-ink active:bg-paper-2"
                  >
                    <RefreshCcw className="h-4 w-4" strokeWidth={1.75} />
                    Kirim ulang
                  </Link>
                </div>
              </>
            )}

            {invoice.status === "paid" && (
              <>
                <Link
                  href={`/invoices/${invoice.id}/send`}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink text-[14.5px] font-semibold text-paper active:scale-[0.99]"
                >
                  <Send className="h-4 w-4" strokeWidth={2} />
                  Kirim bukti ke WhatsApp
                </Link>
                <UnmarkPaidButton id={invoice.id} />
                <DuplicateButton id={invoice.id} />
              </>
            )}

            {invoice.status === "sent" && invoice.finalized_at && (
              <div className="mt-1">
                <DuplicateButton id={invoice.id} />
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

function Row({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 ${emphasis ? "pt-2 border-t border-line" : ""}`}
    >
      <span
        className={`${emphasis ? "font-semibold text-ink" : "text-ink-3"} text-[13px]`}
      >
        {label}
      </span>
      <span
        className={`font-mono tabular-nums ${emphasis ? "text-[16px] font-bold text-ink tracking-[-0.01em]" : "text-[13.5px] text-ink-2"}`}
      >
        {value}
      </span>
    </div>
  );
}
