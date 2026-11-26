import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: { label: string; href: string };
};

export default function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-paper-2/40 px-6 py-12 text-center">
      <div
        aria-hidden
        className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-paper text-ink border border-line"
      >
        {icon}
      </div>
      <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
        {title}
      </h3>
      {description && (
        <p className="mt-1 max-w-[36ch] text-[13.5px] leading-relaxed text-ink-3">
          {description}
        </p>
      )}
      {action && (
        <Link
          href={action.href}
          className="mt-5 inline-flex h-11 items-center gap-2 rounded-md bg-ink px-4 text-[14px] font-semibold text-paper active:scale-[0.98]"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
