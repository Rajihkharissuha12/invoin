"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Mail } from "lucide-react";

type Props = {
  cooldownSeconds?: number;
};

export default function ResendButton({ cooldownSeconds = 60 }: Props) {
  const { pending } = useFormStatus();
  const [remaining, setRemaining] = useState(0);
  const prevPending = useRef(false);

  // Start cooldown on the pending→idle transition (when the action resolves).
  useEffect(() => {
    if (prevPending.current && !pending) {
      setRemaining(cooldownSeconds);
    }
    prevPending.current = pending;
  }, [pending, cooldownSeconds]);

  useEffect(() => {
    if (remaining <= 0) return;
    const id = window.setInterval(() => {
      setRemaining((v) => (v > 0 ? v - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [remaining]);

  const disabled = pending || remaining > 0;
  const label =
    remaining > 0
      ? `Kirim ulang (${remaining} dtk)`
      : pending
        ? "Mengirim ulang…"
        : "Kirim ulang email";

  return (
    <button
      type="submit"
      disabled={disabled}
      aria-busy={pending || undefined}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper px-4 text-[14px] font-medium text-ink transition-colors duration-200 hover:border-ink hover:bg-paper-2 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
      ) : (
        <Mail className="h-4 w-4" strokeWidth={1.75} />
      )}
      {label}
    </button>
  );
}
