"use client";

import { useActionState } from "react";
import { AlertCircle } from "lucide-react";
import TextField from "@/components/auth/TextField";
import PasswordField from "@/components/auth/PasswordField";
import SubmitButton from "@/components/auth/SubmitButton";
import { registerAction, type RegisterState } from "./actions";
import { MIN_PASSWORD } from "@/lib/validators";

const initial: RegisterState = {};

export default function RegisterForm() {
  const [state, formAction] = useActionState(registerAction, initial);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <TextField
        label="Nama tampilan"
        name="displayName"
        type="text"
        autoComplete="name"
        required
        placeholder="mis. Rani Pertiwi"
        error={state.fieldErrors?.displayName}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="kamu@contoh.com"
        error={state.fieldErrors?.email}
      />
      <PasswordField
        label="Kata sandi"
        name="password"
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD}
        hint={`Minimal ${MIN_PASSWORD} karakter.`}
        error={state.fieldErrors?.password}
      />
      <PasswordField
        label="Ulangi kata sandi"
        name="confirmPassword"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirmPassword}
      />

      {state.formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5 text-[13px] text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{state.formError}</span>
        </div>
      )}

      <SubmitButton pendingLabel="Membuat akun…">Daftar</SubmitButton>
    </form>
  );
}
