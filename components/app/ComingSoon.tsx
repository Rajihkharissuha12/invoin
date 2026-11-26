import Link from "next/link";
import type { ReactNode } from "react";
import { Clock } from "lucide-react";
import TopBar from "./TopBar";

type Props = {
  title: string;
  subtitle?: string;
  description?: ReactNode;
  back?: { href: string; label?: string };
  displayName?: string | null;
};

export default function ComingSoon({
  title,
  subtitle,
  description,
  back = { href: "/dashboard", label: "Beranda" },
  displayName = null,
}: Props) {
  return (
    <>
      <TopBar
        subtitle={subtitle ?? "Segera hadir"}
        title={title}
        displayName={displayName}
        back={back}
      />
      <main className="flex min-h-[calc(100dvh-14rem)] flex-col items-center justify-center px-6 pb-nav text-center">
        <div
          aria-hidden
          className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl border border-line bg-paper-2 text-ink-3"
        >
          <Clock className="h-6 w-6" strokeWidth={1.5} />
        </div>
        <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink">
          Segera hadir
        </h2>
        <p className="mt-2 max-w-[36ch] text-[14px] leading-relaxed text-ink-3">
          {description ??
            "Halaman ini sedang kami siapkan. Sementara, kamu bisa kembali ke beranda."}
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-ink px-5 text-[14px] font-semibold text-paper"
        >
          Kembali ke beranda
        </Link>
      </main>
    </>
  );
}
