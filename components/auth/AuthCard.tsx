import type { ReactNode } from "react";

type Props = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
};

export default function AuthCard({
  eyebrow,
  title,
  description,
  children,
  footer,
}: Props) {
  return (
    <div className="mx-auto flex w-full max-w-[420px] flex-col">
      {eyebrow && (
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          {eyebrow}
        </p>
      )}
      <h1 className="mt-3 text-[clamp(26px,4vw,34px)] font-bold leading-[1.15] tracking-[-0.02em] text-ink">
        {title}
      </h1>
      {description && (
        <p className="mt-2 text-[14.5px] leading-relaxed text-ink-3">
          {description}
        </p>
      )}
      <div className="mt-7 flex flex-col gap-4">{children}</div>
      {footer && (
        <div className="mt-6 border-t border-line pt-5 text-[13.5px] text-ink-3">
          {footer}
        </div>
      )}
    </div>
  );
}
