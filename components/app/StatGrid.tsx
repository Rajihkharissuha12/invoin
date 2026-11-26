import { Clock, AlertTriangle, Send, CheckCircle2 } from "lucide-react";
import { rupiah } from "@/lib/format";
import type { DashboardAggregates } from "@/lib/data/types";

type Tone = "neutral" | "warn" | "ok";

function Stat({
  label,
  value,
  sub,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sub?: string;
  icon: typeof Clock;
  tone?: Tone;
}) {
  const iconClass =
    tone === "warn" ? "text-danger" : tone === "ok" ? "text-success" : "text-ink-3";
  return (
    <div className="rounded-xl border border-line bg-paper p-4 sm:p-5">
      <div className="flex items-center gap-1.5 text-muted">
        <Icon className={`h-3.5 w-3.5 ${iconClass}`} strokeWidth={1.75} />
        <p className="font-mono text-[10.5px] uppercase tracking-[0.14em]">
          {label}
        </p>
      </div>
      <p className="mt-2.5 font-mono text-[18px] font-bold tabular-nums tracking-[-0.02em] text-ink sm:text-[20px]">
        {value}
      </p>
      {sub && (
        <p className="mt-0.5 text-[11.5px] text-ink-3">{sub}</p>
      )}
    </div>
  );
}

export default function StatGrid({ data }: { data: DashboardAggregates }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Stat
        label="Belum dibayar"
        value={rupiah(data.outstandingTotal)}
        icon={Clock}
        tone="neutral"
      />
      <Stat
        label="Jatuh tempo"
        value={String(data.overdueCount)}
        sub={data.overdueCount === 0 ? "Aman, semuanya lancar" : "invoice terlambat"}
        icon={AlertTriangle}
        tone={data.overdueCount > 0 ? "warn" : "neutral"}
      />
      <Stat
        label="Terkirim bulan ini"
        value={String(data.sentThisMonth)}
        icon={Send}
      />
      <Stat
        label="Lunas bulan ini"
        value={String(data.paidThisMonth)}
        icon={CheckCircle2}
        tone="ok"
      />
    </div>
  );
}
