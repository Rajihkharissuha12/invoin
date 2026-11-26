"use client";

import { useActionState, useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import TextField from "@/components/auth/TextField";
import SubmitButton from "@/components/auth/SubmitButton";
import {
  saveBusinessProfileAction,
  type BusinessState,
} from "./actions";

type Initial = {
  name: string;
  address: string;
  npwp: string;
  bank_name: string;
  bank_number: string;
  bank_holder: string;
  invoice_prefix: string;
  wa_template: string;
};

export default function BusinessForm({ initial }: { initial: Initial }) {
  const [state, formAction] = useActionState<BusinessState, FormData>(
    saveBusinessProfileAction,
    {},
  );
  const okRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.ok) okRef.current?.focus();
  }, [state.ok]);

  const v = state.values ?? initial;
  const err = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <TextField
        label="Nama bisnis"
        name="name"
        type="text"
        required
        maxLength={200}
        defaultValue={v.name}
        placeholder="mis. Rajih Studio"
        hint="Dipakai sebagai nama di atas invoice."
        error={err.name}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="address" className="text-[13px] font-medium text-ink-2">
          Alamat
        </label>
        <textarea
          id="address"
          name="address"
          rows={3}
          maxLength={2000}
          defaultValue={v.address}
          placeholder="Alamat lengkap bisnis (opsional)."
          aria-invalid={err.address ? true : undefined}
          className={`min-h-[88px] w-full rounded-md border bg-paper px-3 py-2 text-[15px] text-ink placeholder:text-muted/70 focus:outline-none ${
            err.address ? "border-danger focus:border-danger" : "border-line-strong focus:border-ink"
          }`}
        />
        {err.address && (
          <p role="alert" className="text-[12.5px] text-danger">
            {err.address}
          </p>
        )}
      </div>

      <TextField
        label="NPWP"
        name="npwp"
        type="text"
        maxLength={50}
        defaultValue={v.npwp}
        placeholder="00.000.000.0-000.000 (opsional)"
        error={err.npwp}
      />

      <fieldset className="flex flex-col gap-3 rounded-xl border border-line bg-paper-2/40 p-4">
        <legend className="px-1 text-[13px] font-semibold text-ink">
          Rekening pembayaran
        </legend>
        <p className="-mt-1 text-[12px] text-muted">
          Ditampilkan di invoice supaya klien tahu ke mana transfer.
        </p>

        <TextField
          label="Nama bank"
          name="bank_name"
          type="text"
          maxLength={50}
          defaultValue={v.bank_name}
          placeholder="mis. BCA"
          error={err.bank_name}
        />
        <TextField
          label="Nomor rekening"
          name="bank_number"
          type="text"
          inputMode="numeric"
          maxLength={50}
          defaultValue={v.bank_number}
          placeholder="123-456-7890"
          error={err.bank_number}
        />
        <TextField
          label="Nama lengkap pemilik rekening"
          name="bank_holder"
          type="text"
          autoComplete="name"
          maxLength={100}
          defaultValue={v.bank_holder}
          placeholder="Sesuai buku rekening"
          error={err.bank_holder}
        />
      </fieldset>

      <TextField
        label="Prefix nomor invoice"
        name="invoice_prefix"
        type="text"
        maxLength={50}
        defaultValue={v.invoice_prefix}
        placeholder="INV-"
        hint="Kosongkan kalau nomor invoice dibuat manual."
        error={err.invoice_prefix}
      />

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="wa_template"
          className="text-[13px] font-medium text-ink-2"
        >
          Template pesan WhatsApp
        </label>
        <textarea
          id="wa_template"
          name="wa_template"
          rows={4}
          maxLength={2000}
          defaultValue={v.wa_template}
          placeholder="Halo {{client}}, berikut invoice {{number}}…"
          aria-invalid={err.wa_template ? true : undefined}
          className={`min-h-[112px] w-full rounded-md border bg-paper px-3 py-2 text-[14.5px] text-ink placeholder:text-muted/70 focus:outline-none ${
            err.wa_template ? "border-danger focus:border-danger" : "border-line-strong focus:border-ink"
          }`}
        />
        <p className="text-[12px] text-muted">
          Opsional. Bisa diisi nanti sebelum kirim invoice.
        </p>
        {err.wa_template && (
          <p role="alert" className="text-[12.5px] text-danger">
            {err.wa_template}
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

      {state.ok && (
        <div
          ref={okRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2 rounded-md border border-line bg-paper-2 px-3 py-2.5 text-[13px] text-ink"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>Profil bisnis disimpan.</span>
        </div>
      )}

      <SubmitButton pendingLabel="Menyimpan…">Simpan</SubmitButton>
    </form>
  );
}
