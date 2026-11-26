"use client";

type Chip<T extends string> = {
  value: T;
  label: string;
  count?: number;
};

type Props<T extends string> = {
  options: ReadonlyArray<Chip<T>>;
  value: T;
  onChange: (v: T) => void;
  ariaLabel?: string;
};

export default function FilterChips<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = "Filter",
}: Props<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[13px] font-medium transition-colors active:scale-[0.98] ${
              active
                ? "border-ink bg-ink text-paper"
                : "border-line-strong bg-paper text-ink-2"
            }`}
          >
            {opt.label}
            {typeof opt.count === "number" && (
              <span
                className={`font-mono text-[10.5px] tabular-nums ${
                  active ? "text-paper/70" : "text-muted"
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
