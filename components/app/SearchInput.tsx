"use client";

import { useRef, type InputHTMLAttributes } from "react";
import { Search, X } from "lucide-react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
  value: string;
  onValueChange: (v: string) => void;
};

export default function SearchInput({
  label,
  value,
  onValueChange,
  placeholder = "Cari…",
  autoComplete = "off",
  inputMode = "search",
  enterKeyHint = "search",
  className = "",
  ...rest
}: Props) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <label className={`relative flex items-center ${className}`}>
      {label && (
        <span className="sr-only">{label}</span>
      )}
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3 h-4 w-4 text-muted"
        strokeWidth={1.75}
      />
      <input
        ref={ref}
        type="search"
        inputMode={inputMode}
        enterKeyHint={enterKeyHint}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-md border border-line-strong bg-paper pl-9 pr-10 text-[15px] text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none"
        {...rest}
      />
      {value && (
        <button
          type="button"
          aria-label="Bersihkan"
          onClick={() => {
            onValueChange("");
            ref.current?.focus();
          }}
          className="absolute right-1 flex h-9 w-9 items-center justify-center rounded-md text-muted active:bg-paper-2"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      )}
    </label>
  );
}
