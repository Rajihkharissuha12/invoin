import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Reveal from "./Reveal";

export default function CtaClose() {
  return (
    <section
      aria-labelledby="cta-title"
      className="relative overflow-hidden border-b border-line bg-ink text-paper"
    >
      {/* subtle vertical grid line */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-paper/10"
      />

      <div className="relative mx-auto flex w-full max-w-[1120px] flex-col items-start gap-8 px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <Reveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-paper/60">
            Mulai
          </p>
          <h2
            id="cta-title"
            className="mt-3 max-w-[18ch] text-[clamp(32px,5vw,56px)] font-bold leading-[1.05] tracking-[-0.03em]"
          >
            Invoice berikutnya,{" "}
            <span className="text-paper/70">kirim dalam semenit.</span>
          </h2>
        </Reveal>

        <Reveal delay={80}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/login"
              className="group inline-flex h-12 min-w-[180px] items-center justify-center gap-2 rounded-md bg-paper px-5 text-[15px] font-semibold text-ink transition-colors hover:bg-paper-2"
            >
              Mulai Gratis
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center justify-center rounded-md border border-paper/20 px-5 text-[15px] font-medium text-paper transition-colors hover:border-paper/50"
            >
              Masuk ke akun
            </Link>
          </div>
        </Reveal>

        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-paper/50">
          Tanpa kartu kredit · Tanpa App Store · Dapat dicoba di HP
        </p>
      </div>
    </section>
  );
}
