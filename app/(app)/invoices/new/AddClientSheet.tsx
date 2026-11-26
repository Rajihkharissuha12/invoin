"use client";

import { useState, useTransition } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import BottomSheet from "@/components/app/BottomSheet";
import { normalizeWhatsapp } from "@/lib/calc";
import { addClientSchema } from "@/lib/validators/invoice";

export default function AddClientSheet({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreate: (name: string, whatsapp: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [waRaw, setWaRaw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const normalizedWa = normalizeWhatsapp(waRaw);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!normalizedWa) {
      setError("Nomor WhatsApp belum benar. Contoh: 081234567890");
      return;
    }
    const parsed = addClientSchema.safeParse({ name, whatsapp: normalizedWa });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Isian belum lengkap.");
      return;
    }
    startTransition(async () => {
      try {
        await onCreate(parsed.data.name, parsed.data.whatsapp);
        setName("");
        setWaRaw("");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal menyimpan klien.",
        );
      }
    });
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Klien baru"
      description="Kamu bisa tambah lebih lengkap (NPWP, catatan) nanti."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 pb-2" noValidate>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-2">Nama klien</span>
          <input
            type="text"
            autoComplete="off"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="mis. Toko Kopi Lentera"
            className="h-12 w-full rounded-md border border-line-strong bg-paper px-3 text-[15px] text-ink focus:border-ink focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-2">Nomor WhatsApp</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="off"
            required
            value={waRaw}
            onChange={(e) => setWaRaw(e.target.value)}
            placeholder="081234567890"
            className="h-12 w-full rounded-md border border-line-strong bg-paper px-3 font-mono text-[15px] tabular-nums text-ink focus:border-ink focus:outline-none"
          />
          <span className="text-[11.5px] text-muted">
            {normalizedWa
              ? `Disimpan sebagai ${normalizedWa}`
              : "08xx akan diubah jadi +628xx otomatis."}
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4" strokeWidth={1.75} />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink text-[15px] font-semibold text-paper active:scale-[0.99] disabled:opacity-70"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          Simpan & lanjut
        </button>
      </form>
    </BottomSheet>
  );
}
