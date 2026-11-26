import Link from "next/link";
import { Zap, ArrowRight } from "lucide-react";
import type { Quota } from "@/lib/data/types";

export default function QuotaCard({ quota }: { quota: Quota }) {
  if (quota.unlimited) {
    return (
      <section
        aria-label="Kuota invoice"
        className="rounded-xl border border-success/30 bg-success/5 p-4 sm:p-5"
      >
        <div className="flex items-center gap-2 text-success">
          <Zap className="h-4 w-4" strokeWidth={1.75} />
          <p className="font-mono text-[11px] uppercase tracking-[0.14em]">
            Paket aktif
          </p>
        </div>
        <h2 className="mt-2 text-[20px] font-bold tracking-[-0.02em] text-ink">
          Invoice tak terbatas
        </h2>
        <p className="mt-1 text-[13px] text-ink-3">
          Kamu sedang di paket berbayar. Buat sebanyak yang kamu mau.
        </p>
      </section>
    );
  }

  const pct = Math.min(100, Math.round((quota.used / Math.max(1, quota.limit)) * 100));
  const nearLimit = quota.used >= quota.limit - 2;
  const isFull = quota.used >= quota.limit;

  const tone = isFull
    ? "border-danger/30 bg-danger/5"
    : nearLimit
      ? "border-amber-500/30 bg-amber-500/5 dark:border-amber-400/30 dark:bg-amber-400/5"
      : "border-line bg-paper";

  const barColor = isFull
    ? "bg-danger"
    : nearLimit
      ? "bg-amber-500 dark:bg-amber-400"
      : "bg-ink";

  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const daysLeft = Math.ceil(
    (nextMonth.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
  );

  return (
    <section
      aria-label="Kuota invoice bulan ini"
      className={`relative overflow-hidden rounded-xl border p-4 sm:p-5 ${tone}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            Kuota bulan ini
          </p>
          <h2 className="mt-2 text-[22px] font-bold tracking-[-0.02em] text-ink">
            <span className="tabular-nums">{quota.used}</span>
            <span className="text-ink-3"> / {quota.limit}</span>
            <span className="ml-2 text-[13px] font-medium text-muted">invoice</span>
          </h2>
        </div>
        {(nearLimit || isFull) && (
          <Link
            href="/plans"
            className="inline-flex h-11 items-center gap-1.5 rounded-md bg-ink px-3.5 text-[13px] font-semibold text-paper active:scale-[0.98]"
          >
            Lihat paket
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </Link>
        )}
      </div>

      <div
        className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuenow={quota.used}
        aria-valuemin={0}
        aria-valuemax={quota.limit}
      >
        <div
          className={`h-full ${barColor} transition-[width] duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <p className="mt-3 text-[12px] text-ink-3">
        {isFull
          ? "Kuota habis. Upgrade untuk lanjut mengirim."
          : nearLimit
            ? `Tersisa ${quota.limit - quota.used} invoice.`
            : `Reset ${daysLeft} hari lagi (tanggal 1).`}
      </p>
    </section>
  );
}
