import { forwardRef, type InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

const TextField = forwardRef<HTMLInputElement, Props>(function TextField(
  { label, error, hint, id, name, className = "", ...props },
  ref,
) {
  const fieldId = id ?? name;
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
      <input
        ref={ref}
        id={fieldId}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`h-11 w-full rounded-md border bg-paper px-3 text-[15px] text-ink placeholder:text-muted/70 transition-colors focus:outline-none ${
          error
            ? "border-danger focus:border-danger"
            : "border-line-strong focus:border-ink"
        } ${className}`}
        {...props}
      />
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
});

export default TextField;
