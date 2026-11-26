"use client";

import { useTransition } from "react";
import { Copy, Loader2 } from "lucide-react";
import { duplicateAsDraftAction } from "../[id]/edit/actions";

export default function DuplicateButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  function handle() {
    startTransition(async () => {
      try {
        await duplicateAsDraftAction(id);
      } catch {
        // noop — redirect inside action handles flow; errors surface via dev console
      }
    });
  }
  return (
    <button
      type="button"
      onClick={handle}
      disabled={pending}
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-line bg-paper text-[13.5px] font-medium text-ink active:bg-paper-2 disabled:opacity-60"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" strokeWidth={1.75} />}
      Duplikat sebagai draft baru
    </button>
  );
}
