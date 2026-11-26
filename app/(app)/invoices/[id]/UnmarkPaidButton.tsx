"use client";

import { useState, useTransition } from "react";
import { Undo2, Loader2 } from "lucide-react";
import BottomSheet from "@/components/app/BottomSheet";
import { unmarkPaidAction } from "./actions";

export default function UnmarkPaidButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const res = await unmarkPaidAction(id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper px-4 text-[13.5px] font-medium text-ink active:bg-paper-2"
      >
        <Undo2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        Batalkan tanda lunas
      </button>

      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title="Batalkan tanda lunas?"
        description="Status kembali ke Terkirim dan tanggal lunas dihapus."
      >
        <div className="flex flex-col gap-3 pb-2">
          {error && (
            <p role="alert" className="text-[12.5px] text-danger">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={pending}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-danger text-[15px] font-semibold text-paper active:scale-[0.99] disabled:opacity-70"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Ya, batalkan
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex h-11 w-full items-center justify-center rounded-md border border-line bg-paper text-[14px] font-medium text-ink active:bg-paper-2"
          >
            Jangan jadi
          </button>
        </div>
      </BottomSheet>
    </>
  );
}
