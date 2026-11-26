"use client";

import { useState } from "react";
import { MessageCircle, Copy, Check, Phone } from "lucide-react";
import BottomSheet from "@/components/app/BottomSheet";
import type { ClientRow } from "@/lib/data/types";
import { initials, waNumber } from "@/lib/format";

export default function ClientsList({ rows }: { rows: ClientRow[] }) {
  const [active, setActive] = useState<ClientRow | null>(null);
  const [copied, setCopied] = useState(false);

  const waLink = (() => {
    const n = active ? waNumber(active.whatsapp) : null;
    return n ? `https://wa.me/${n}` : null;
  })();

  async function copyNumber() {
    if (!active?.whatsapp) return;
    try {
      await navigator.clipboard.writeText(active.whatsapp);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {}
  }

  return (
    <>
      <ul className="divide-y divide-line">
        {rows.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => setActive(c)}
              className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-paper-2 sm:px-6"
            >
              <span
                aria-hidden
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper-2 text-[12.5px] font-semibold text-ink"
              >
                {initials(c.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-medium text-ink">
                  {c.name}
                </p>
                <p className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-ink-3">
                  {c.whatsapp ? (
                    <>
                      <Phone className="h-3 w-3" strokeWidth={1.75} />
                      <span className="font-mono tabular-nums">{c.whatsapp}</span>
                    </>
                  ) : (
                    "Tanpa nomor WhatsApp"
                  )}
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                {c.invoice_count} inv
              </span>
            </button>
          </li>
        ))}
      </ul>

      <BottomSheet
        open={!!active}
        onOpenChange={(v) => !v && setActive(null)}
        title={active?.name ?? ""}
        description={active?.whatsapp ?? "Klien ini belum punya nomor WhatsApp."}
      >
        <div className="flex flex-col gap-2 pb-3">
          {waLink && (
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 items-center gap-3 rounded-md border border-line bg-paper px-4 text-[14.5px] text-ink active:bg-paper-2"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-md" style={{ background: "var(--color-wa)", color: "#fff" }}>
                <MessageCircle className="h-4 w-4" strokeWidth={2} />
              </span>
              Chat di WhatsApp
            </a>
          )}
          {active?.whatsapp && (
            <button
              type="button"
              onClick={copyNumber}
              className="flex h-12 items-center gap-3 rounded-md border border-line bg-paper px-4 text-left text-[14.5px] text-ink active:bg-paper-2"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-paper-2 text-ink">
                {copied ? (
                  <Check className="h-4 w-4 text-success" strokeWidth={2} />
                ) : (
                  <Copy className="h-4 w-4" strokeWidth={1.75} />
                )}
              </span>
              {copied ? "Tersalin!" : "Salin nomor"}
            </button>
          )}
        </div>
      </BottomSheet>
    </>
  );
}
