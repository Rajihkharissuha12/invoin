import Link from "next/link";
import { ArrowRight, ArrowDown } from "lucide-react";
import InvoiceMockup from "./InvoiceMockup";
import WhatsAppMockup from "./WhatsAppMockup";

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      {/* soft paper strip right half, no gradient */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 bg-paper-2 lg:block"
      />
      <div className="relative mx-auto grid w-full max-w-[1120px] grid-cols-1 gap-y-14 px-5 pb-20 pt-14 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-12 lg:gap-x-10 lg:pb-28 lg:pt-24">
        {/* Left: copy */}
        <div className="lg:col-span-6 lg:pt-4">
          <p className="rise rise-1 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Khusus tagih via WhatsApp
          </p>

          <h1 className="rise rise-2 mt-5 text-[clamp(38px,6.5vw,68px)] font-bold leading-[1.04] tracking-[-0.03em] text-ink">
            Invoice selesai dalam
            <span className="relative mx-2 inline-block">
              <span
                aria-hidden
                className="absolute inset-x-[-4px] bottom-[6%] h-[8px] -skew-x-6 rounded-sm"
                style={{ background: "color-mix(in oklab, var(--color-accent) 22%, transparent)" }}
              />
              <span className="relative">60 detik</span>
            </span>
            —<br className="hidden sm:block" /> kirim lewat WhatsApp.
          </h1>

          <p className="rise rise-3 mt-5 max-w-[46ch] text-[16.5px] leading-relaxed text-ink-3 sm:text-[17px]">
            Buat invoice rapi lengkap dengan rekening, kirim PDF-nya ke
            WhatsApp klien tanpa pindah aplikasi. Dibuat untuk freelancer
            dan UMKM di Indonesia.
          </p>

          <div className="rise rise-4 mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/login"
              className="group inline-flex h-12 min-w-[180px] items-center justify-center gap-2 rounded-md bg-ink px-5 text-[15px] font-semibold text-paper transition-all duration-200 hover:bg-ink-2"
            >
              Mulai Gratis
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </Link>
            <a
              href="#cara"
              className="inline-flex h-12 items-center justify-center gap-1.5 rounded-md px-3 text-[15px] font-medium text-ink-2 transition-colors hover:text-ink"
            >
              Lihat cara kerja
              <ArrowDown className="h-4 w-4" strokeWidth={2} />
            </a>
          </div>

          <ul className="rise rise-5 mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-muted">
            <li className="inline-flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-accent" />
              Tanpa daftar lama
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-accent" />
              Jalan di HP & laptop
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-accent" />
              Data disimpan di perangkat
            </li>
          </ul>
        </div>

        {/* Right: mockup stack */}
        <div className="relative lg:col-span-6">
          <div className="relative mx-auto max-w-[480px] lg:ml-6 lg:mr-[-40px] lg:max-w-none">
            <div
              aria-hidden
              className="absolute -right-6 top-6 hidden h-24 w-24 rounded-full border border-line lg:block"
            />
            <div className="rise rise-3 relative">
              <InvoiceMockup />
            </div>
            <div
              aria-hidden
              className="rise rise-4 absolute -bottom-6 -left-2 z-10 sm:-left-6 lg:-bottom-10 lg:-left-16"
            >
              <WhatsAppMockup />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
