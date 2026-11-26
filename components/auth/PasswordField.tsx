"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  error?: string;
  hint?: string;
};

export default function PasswordField({
  label,
  error,
  hint,
  id,
  name,
  className = "",
  ...props
}: Props) {
  const reactId = useId();
  const fieldId = id ?? name ?? reactId;
  const [visible, setVisible] = useState(false);
  const describedBy = error
    ? `${fieldId}-error`
    : hint
      ? `${fieldId}-hint`
      : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={fieldId}
        className="text-[13px] font-medium text-ink-2"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={fieldId}
          name={name}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-11 w-full rounded-md border bg-paper pr-11 pl-3 text-[15px] text-ink placeholder:text-muted/70 transition-colors focus:outline-none ${
            error
              ? "border-danger focus:border-danger"
              : "border-line-strong focus:border-ink"
          } ${className}`}
          {...props}
        />
        <button
          type="button"
          aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted transition-colors hover:text-ink"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={1.75} />
          )}
        </button>
      </div>
      {hint && !error && (
        <p id={`${fieldId}-hint`} className="text-[12px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${fieldId}-error`}
          role="alert"
          className="text-[12.5px] text-danger"
        >
          {error}
        </p>
      )}
    </div>
  );
}
