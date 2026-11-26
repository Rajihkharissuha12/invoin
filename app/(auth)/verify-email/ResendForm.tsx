"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import ResendButton from "@/components/auth/ResendButton";
import { resendAction, type ResendState } from "./actions";

const initial: ResendState = {};

export default function ResendForm({ email }: { email: string }) {
  const [state, formAction] = useActionState(resendAction, initial);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="email" value={email} />
      <ResendButton cooldownSeconds={60} />

      {state.info && (
        <p
          role="alert"
          className="inline-flex items-start gap-2 text-[12.5px] text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          {state.info}
        </p>
      )}
      {state.error && (
        <p
          role="alert"
          className="inline-flex items-start gap-2 text-[12.5px] text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          {state.error}
        </p>
      )}
    </form>
  );
}
