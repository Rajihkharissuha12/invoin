"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { CheckCircle2, AlertCircle, Undo2, Loader2 } from "lucide-react";
import BottomSheet from "@/components/app/BottomSheet";
import { markPaidAction, unmarkPaidAction } from "./actions";
import { rupiah, fmtDate } from "@/lib/format";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  invoice: {
    id: string;
    number: string | null;
    client_name: string;
    total: number;
  };
};

function todayInputValue(): string {
  const jkt = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const y = jkt.getFullYear();
  const m = String(jkt.getMonth() + 1).padStart(2, "0");
  const d = String(jkt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function MarkPaidSheet({ open, onOpenChange, invoice }: Props) {
  const today = todayInputValue();
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [undoVisible, setUndoVisible] = useState(false);
  const [undoRemaining, setUndoRemaining] = useState(0);
  const undoTimer = useRef<number | null>(null);

  // 6-second countdown for undo toast.
  useEffect(() => {
    if (!undoVisible || undoRemaining <= 0) return;
    const t = window.setTimeout(() => {
      setUndoRemaining((v) => {
        if (v <= 1) {
          // Fire a microtask to avoid setState-in-effect on the sibling.
          queueMicrotask(() => setUndoVisible(false));
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => window.clearTimeout(t);
  }, [undoVisible, undoRemaining]);

  useEffect(() => {
    const ref = undoTimer;
    return () => {
      if (ref.current) window.clearTimeout(ref.current);
    };
  }, []);

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const res = await markPaidAction(invoice.id, date);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onOpenChange(false);
      setUndoVisible(true);
      setUndoRemaining(6);
    });
  }

  function handleUndo() {
    setUndoVisible(false);
    startTransition(async () => {
      await unmarkPaidAction(invoice.id);
    });
  }

  return (
    <>
      <BottomSheet
        open={open}
        onOpenChange={onOpenChange}
        title="Tandai lunas"
        description={`${invoice.client_name} · ${invoice.number ?? "(tanpa nomor)"} · ${rupiah(invoice.total)}`}
      >
        <div className="flex flex-col gap-4 pb-2">
          <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2.5 text-[12.5px] leading-relaxed text-ink-2 dark:border-amber-400/30 dark:bg-amber-400/5">
            Pastikan uang sudah masuk ke rekeningmu. iflue tidak mengecek
            pembayaran secara otomatis.
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink-2">
              Tanggal uang masuk
            </span>
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => setDate(e.target.value)}
              className="h-12 w-full rounded-md border border-line-strong bg-paper px-3 text-[15px] text-ink focus:border-ink focus:outline-none"
            />
            <span className="text-[11.5px] text-muted">
              Default hari ini. Tidak boleh di masa depan.
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5 text-[12.5px] text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            disabled={pending}
            aria-busy={pending || undefined}
            className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink text-[15px] font-semibold text-paper transition-transform active:scale-[0.99] disabled:opacity-70"
          >
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan…
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                Ya, tandai lunas
              </>
            )}
          </button>
        </div>
      </BottomSheet>

      {undoVisible && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto fixed inset-x-0 z-[60] mx-auto flex max-w-[480px] items-center gap-3 rounded-xl border border-line bg-ink px-4 py-3 text-paper shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)]"
          style={{
            bottom:
              "calc(72px + env(safe-area-inset-bottom) + 12px)",
            left: 16,
            right: 16,
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" strokeWidth={2} />
          <div className="min-w-0 flex-1 text-[13.5px] leading-tight">
            <p className="font-medium">Ditandai lunas</p>
            <p className="text-paper/70 text-[11.5px]">
              {fmtDate(date)} · hilang {undoRemaining} dtk
            </p>
          </div>
          <button
            type="button"
            onClick={handleUndo}
            disabled={pending}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-paper/20 px-3 text-[13px] font-semibold text-paper active:bg-paper/10"
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={2} />
            Urungkan
          </button>
        </div>
      )}
    </>
  );
}
