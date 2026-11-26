"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "ghost";
  className?: string;
};

export default function SubmitButton({
  children,
  pendingLabel = "Memproses…",
  variant = "primary",
  className = "",
}: Props) {
  const { pending } = useFormStatus();

  const base =
    "inline-flex h-11 w-full items-center justify-center gap-2 rounded-md text-[14.5px] font-semibold transition-colors duration-200 disabled:cursor-not-allowed";
  const style =
    variant === "primary"
      ? "bg-ink text-paper hover:bg-ink-2 disabled:opacity-70"
      : "border border-line-strong bg-paper text-ink hover:border-ink hover:bg-paper-2 disabled:opacity-70";

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className={`${base} ${style} ${className}`}
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
