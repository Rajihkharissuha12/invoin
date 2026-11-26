"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import MarkPaidSheet from "./MarkPaidSheet";

export default function MarkPaidButton({
  invoice,
}: {
  invoice: {
    id: string;
    number: string | null;
    client_name: string;
    total: number;
  };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink text-[14.5px] font-semibold text-paper transition-transform active:scale-[0.99]"
      >
        <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
        Tandai lunas
      </button>
      <MarkPaidSheet open={open} onOpenChange={setOpen} invoice={invoice} />
    </>
  );
}
