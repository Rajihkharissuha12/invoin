"use client";

import { useActionState } from "react";
import { AlertCircle } from "lucide-react";
import TextField from "@/components/auth/TextField";
import PasswordField from "@/components/auth/PasswordField";
import SubmitButton from "@/components/auth/SubmitButton";
import { loginAction, type LoginState } from "./actions";

const initial: LoginState = {};

export default function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState(loginAction, initial);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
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
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />

      {state.formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5 text-[13px] text-danger"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            strokeWidth={1.75}
          />
          <span>{state.formError}</span>
        </div>
      )}

      <SubmitButton pendingLabel="Memeriksa…">Masuk</SubmitButton>
    </form>
  );
}
