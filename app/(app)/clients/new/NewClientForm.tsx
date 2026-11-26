"use client";

import { useActionState, useState } from "react";
import { AlertCircle } from "lucide-react";
import TextField from "@/components/auth/TextField";
import SubmitButton from "@/components/auth/SubmitButton";
import { normalizeWhatsapp } from "@/lib/calc";
import { createClientAction, type NewClientState } from "./actions";

export default function NewClientForm() {
  const [state, formAction] = useActionState<NewClientState, FormData>(
    createClientAction,
    {},
  );
  const [waRaw, setWaRaw] = useState(state.values?.whatsapp ?? "");
  const normalizedWa = normalizeWhatsapp(waRaw);
  const v = state.values;
  const err = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <TextField
        label="Nama klien"
        name="name"
        type="text"
        required
        maxLength={200}
        autoComplete="off"
        defaultValue={v?.name ?? ""}
        placeholder="mis. Toko Kopi Lentera"
        error={err.name}
      />

      <TextField
        label="Nomor WhatsApp"
        name="whatsapp"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        required
        value={waRaw}
        onChange={(e) => setWaRaw(e.target.value)}
        placeholder="081234567890"
        className="font-mono tabular-nums"
        hint={
          normalizedWa
            ? `Disimpan sebagai ${normalizedWa}`
            : "08xx akan diubah jadi +628xx otomatis."
        }
        error={err.whatsapp}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="notes" className="text-[13px] font-medium text-ink-2">
          Catatan
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={2000}
          defaultValue={v?.notes ?? ""}
          placeholder="Opsional: PIC, NPWP klien, alamat kirim, dll."
          aria-invalid={err.notes ? true : undefined}
          className={`min-h-[88px] w-full rounded-md border bg-paper px-3 py-2 text-[15px] text-ink placeholder:text-muted/70 focus:outline-none ${
            err.notes
              ? "border-danger focus:border-danger"
              : "border-line-strong focus:border-ink"
          }`}
        />
        {err.notes && (
          <p role="alert" className="text-[12.5px] text-danger">
            {err.notes}
          </p>
        )}
      </div>

      {state.formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5 text-[13px] text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{state.formError}</span>
        </div>
      )}

      <SubmitButton pendingLabel="Menyimpan…">Simpan klien</SubmitButton>
    </form>
  );
}
