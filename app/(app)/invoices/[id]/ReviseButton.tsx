"use client";

import { useTransition } from "react";
import { FileEdit, Loader2 } from "lucide-react";
import { duplicateAsDraftAction } from "./edit/actions";

type Variant = "primary" | "secondary";

export default function ReviseButton({
  id,
  variant = "secondary",
  className = "",
}: {
  id: string;
  variant?: Variant;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();

  function handle() {
    startTransition(async () => {
      try {
        await duplicateAsDraftAction(id);
      } catch {
        // noop — the server action redirects on success; failures surface in logs.
      }
    });
  }

  const base =
    "inline-flex items-center justify-center gap-2 rounded-md text-[13.5px] font-medium active:scale-[0.99] disabled:opacity-60";
  const style =
    variant === "primary"
      ? "h-12 bg-ink text-paper text-[14.5px] font-semibold"
      : "h-11 border border-line-strong bg-paper text-ink active:bg-paper-2";

  return (
    <button
      type="button"
      onClick={handle}
      disabled={pending}
      className={`${base} ${style} ${className}`}
    >
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
      ) : (
        <FileEdit className="h-4 w-4" strokeWidth={1.75} />
      )}
      Kirim ulang edit
    </button>
  );
}
