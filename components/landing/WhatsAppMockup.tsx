import { Paperclip, Send } from "lucide-react";

export default function WhatsAppMockup() {
  return (
    <div
      aria-hidden
      className="w-[260px] overflow-hidden rounded-[18px] border border-line bg-paper"
      style={{
        boxShadow:
          "0 24px 48px -16px rgba(11,13,16,0.24), 0 2px 0 rgba(11,13,16,0.04)",
      }}
    >
      {/* Drag handle */}
      <div className="flex justify-center pb-2 pt-2.5">
        <span className="h-1 w-9 rounded-full bg-line-strong" />
      </div>

      {/* Share sheet title */}
      <div className="px-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Bagikan ke
        </p>
      </div>

      {/* App row */}
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span
          className="flex h-10 w-10 items-center justify-center rounded-full text-paper"
          style={{ background: "var(--color-wa)" }}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="currentColor"
            aria-hidden
          >
            <path d="M20.5 3.5A11 11 0 0 0 3.6 17.3L2 22l4.9-1.5A11 11 0 1 0 20.5 3.5Zm-8.4 17a9 9 0 0 1-4.6-1.3l-.3-.2-2.9.9.9-2.8-.2-.3A9 9 0 1 1 12.1 20.5Zm5.1-6.7c-.3-.1-1.7-.8-1.9-.9-.3-.1-.4-.1-.6.1s-.7.9-.9 1.1c-.2.2-.3.2-.6.1a7.3 7.3 0 0 1-3.6-3.2c-.3-.5.3-.5.8-1.6.1-.2 0-.3 0-.5l-.9-2c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.8.4A3 3 0 0 0 6 9c0 1.8 1.3 3.5 1.5 3.8.2.3 2.6 4 6.3 5.6.9.4 1.6.6 2.1.8.9.3 1.7.3 2.3.1.7-.1 2.1-.9 2.4-1.7.3-.9.3-1.6.2-1.7s-.3-.2-.6-.4Z" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-ink">
            WhatsApp
          </p>
          <p className="truncate text-[11px] text-muted">
            Kirim ke Dandy — Toko Kopi Lentera
          </p>
        </div>
      </div>

      {/* Draft preview */}
      <div className="bg-paper-2 px-4 py-4">
        <div className="flex items-center gap-2 rounded-lg border border-line bg-paper px-3 py-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink/90 text-paper">
            <Paperclip className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-medium text-ink">
              INV-1047.pdf
            </p>
            <p className="text-[10px] text-muted">142 KB · 1 halaman</p>
          </div>
        </div>

        <div className="mt-2.5 rounded-lg border border-line bg-paper px-3 py-2.5 text-[12px] leading-relaxed text-ink-2">
          Halo Kak Dandy, ini invoice{" "}
          <span className="font-mono tabular-nums">#INV-1047</span> untuk
          pesanan kemasan. Jatuh tempo{" "}
          <span className="underline decoration-line-strong decoration-1 underline-offset-2">
            24 Nov
          </span>
          . Terima kasih!
        </div>

        <button
          type="button"
          tabIndex={-1}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-[13px] font-semibold text-paper"
          style={{ background: "var(--color-wa)" }}
        >
          <Send className="h-3.5 w-3.5" strokeWidth={2} />
          Kirim lewat WhatsApp
        </button>
      </div>
    </div>
  );
}
