"use client";

import { useFormStatus } from "react-dom";
import { Loader2, LogOut } from "lucide-react";

type Props = {
  compact?: boolean;
};

export default function LogoutButton({ compact = false }: Props) {
  const { pending } = useFormStatus();

  if (compact) {
    return (
      <button
        type="submit"
        aria-label="Keluar"
        disabled={pending}
        aria-busy={pending || undefined}
        className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-line bg-paper text-ink transition-colors duration-200 hover:border-ink hover:bg-paper-2 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
        ) : (
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
        )}
      </button>
    );
  }

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-line bg-paper px-4 text-[13.5px] font-medium text-ink transition-colors duration-200 hover:border-ink hover:bg-paper-2 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
      ) : (
        <LogOut className="h-4 w-4" strokeWidth={1.75} />
      )}
      Keluar
    </button>
  );
}
