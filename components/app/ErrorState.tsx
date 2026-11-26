"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorState({
  title = "Ada yang salah",
  description = "Coba muat ulang halaman. Kalau masih error, periksa koneksi internet.",
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-danger/20 bg-danger/5 px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-danger/30 bg-paper text-danger">
        <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
        {title}
      </h3>
      <p className="mt-1 max-w-[36ch] text-[13px] leading-relaxed text-ink-3">
        {description}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-md border border-line-strong bg-paper px-3 text-[13.5px] font-medium text-ink active:bg-paper-2"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Coba lagi
        </button>
      )}
    </div>
  );
}
