import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Home,
  Plus,
  FileText,
  Zap,
  Send,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { rupiah, fmtDate } from "@/lib/format";
import { getQuota } from "@/lib/data/quota";
import ReviseButton from "../ReviseButton";

export const metadata: Metadata = { title: "Invoice dibagikan" };
export const instant = false;

export default async function SentPage({
  params,
}: PageProps<"/invoices/[id]/sent">) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();

  const [invRes, quota] = await Promise.all([
    supabase
      .from("invoices")
      .select("id,number,total,due_date,status,client_id,clients(name)")
      .eq("id", id)
      .maybeSingle(),
    getQuota(),
  ]);

  if (invRes.error || !invRes.data) notFound();

  const inv = invRes.data as {
    id: string;
    number: string | null;
    total: number;
    due_date: string | null;
    status: "draft" | "sent" | "paid";
    clients: { name: string } | { name: string }[] | null;
  };
  const clientName = Array.isArray(inv.clients)
    ? inv.clients[0]?.name
    : inv.clients?.name;

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 w-full max-w-[560px] items-center gap-3 px-4 sm:px-6">
          <Link
            href="/dashboard"
            aria-label="Beranda"
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-md text-ink active:bg-paper-2"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} />
          </Link>
          <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Terkirim
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[560px] px-5 pt-8 pb-14 sm:px-6">
        <section className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-success/30 bg-success/5 text-success">
            <Check className="h-6 w-6" strokeWidth={2.25} />
          </div>
          <h1 className="mt-4 text-[22px] font-bold tracking-[-0.02em] text-ink">
            Invoice sudah dibagikan
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-ink-3">
            File PDF-nya sudah masuk ke menu bagikan kamu. Kami tidak bisa
            memastikan pesan sampai ke klien — cek di WhatsApp ya.
          </p>
        </section>

        <section className="mt-7 rounded-xl border border-line bg-paper p-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Klien
              </dt>
              <dd className="mt-0.5 truncate text-ink">{clientName ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Nomor
              </dt>
              <dd className="mt-0.5 font-mono tabular-nums text-ink">
                {inv.number ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Total
              </dt>
              <dd className="mt-0.5 font-mono tabular-nums font-semibold text-ink">
                {rupiah(inv.total)}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Jatuh tempo
              </dt>
              <dd className="mt-0.5 text-ink">{fmtDate(inv.due_date)}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-4 rounded-xl border border-line bg-paper-2/60 p-4">
          <div className="flex items-center gap-2 text-ink-2">
            <Zap className="h-4 w-4 text-accent" strokeWidth={1.75} />
            <p className="text-[13px]">
              {quota.unlimited ? (
                <>Paket aktif — invoice tak terbatas.</>
              ) : (
                <>
                  Sisa kuota bulan ini:{" "}
                  <span className="font-semibold text-ink">
                    {Math.max(0, quota.limit - quota.used)}
                  </span>{" "}
                  dari {quota.limit}
                </>
              )}
            </p>
          </div>
        </section>

        <div className="mt-6 flex flex-col gap-2">
          <Link
            href={`/invoices/${inv.id}/send`}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-ink text-[14.5px] font-semibold text-paper active:scale-[0.99]"
          >
            <Send className="h-4 w-4" strokeWidth={2} />
            Kirim ulang
          </Link>
          <ReviseButton id={inv.id} className="w-full" />
          <Link
            href={`/invoices/${inv.id}`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper text-[13.5px] font-medium text-ink active:bg-paper-2"
          >
            <FileText className="h-4 w-4" strokeWidth={2} />
            Lihat invoice
          </Link>
          <Link
            href="/invoices/new"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper text-[13.5px] font-medium text-ink active:bg-paper-2"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Buat invoice lagi
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md text-[13.5px] font-medium text-ink-3 active:text-ink"
          >
            <Home className="h-4 w-4" strokeWidth={1.75} />
            Kembali ke beranda
          </Link>
        </div>

        <p className="mt-6 text-center text-[11.5px] text-muted">
          Tandai lunas nanti dari halaman detail invoice.
        </p>
      </main>
    </div>
  );
}
