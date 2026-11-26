import Link from "next/link";
import { initials } from "@/lib/format";

type Props = {
  title?: string;
  subtitle?: string;
  displayName: string | null;
  rightSlot?: React.ReactNode;
  back?: { href: string; label?: string };
};

export default function TopBar({
  title,
  subtitle,
  displayName,
  rightSlot,
  back,
}: Props) {
  return (
    <header
      className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md pt-safe"
    >
      <div className="mx-auto flex h-14 w-full max-w-[960px] items-center gap-3 px-4 sm:px-6">
        {back ? (
          <Link
            href={back.href}
            aria-label={back.label ?? "Kembali"}
            className="-ml-2 flex h-10 w-10 items-center justify-center rounded-md text-ink active:bg-paper-2"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M15 6l-6 6 6 6"/></svg>
          </Link>
        ) : null}

        <div className="min-w-0 flex-1">
          {subtitle && (
            <p className="truncate font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
              {subtitle}
            </p>
          )}
          <h1 className="truncate text-[16.5px] font-semibold tracking-[-0.01em] text-ink sm:text-[17px]">
            {title ?? "Invoin"}
          </h1>
        </div>

        {rightSlot}

        <Link
          href="/account"
          aria-label="Buka akun"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-[13px] font-semibold tracking-[-0.01em] text-ink active:bg-paper-2"
        >
          {initials(displayName)}
        </Link>
      </div>
    </header>
  );
}
