import Image from "next/image";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
};

const points = [
  "Invoice rapi dalam 60 detik",
  "Kirim PDF + pesan ke WhatsApp langsung dari HP",
  "Banyak profil usaha, data tersimpan di perangkat",
];

export default function AuthSplit({ children }: Props) {
  return (
    <main className="min-h-dvh bg-paper">
      <div className="mx-auto grid min-h-dvh w-full max-w-[1200px] grid-cols-1 lg:grid-cols-[1fr_1fr]">
        {/* Form side */}
        <section className="flex flex-col px-5 py-8 sm:px-10 sm:py-10 lg:py-14 lg:pr-12">
          <Link
            href="/"
            className="inline-flex items-center gap-2 self-start"
            aria-label="Invoin beranda"
          >
            <Image
              src="/icon.svg"
              alt=""
              aria-hidden
              width={28}
              height={28}
              className="h-7 w-7 rounded-md"
            />
            <span className="text-[16px] font-bold tracking-[-0.02em] text-ink">
              Invoin
            </span>
          </Link>

          <div className="flex flex-1 items-center">
            <div className="w-full py-10 sm:py-14">{children}</div>
          </div>
        </section>

        {/* Brand side — only on lg+, uses paper-2 to break rhythm */}
        <aside className="relative hidden border-l border-line bg-paper-2 lg:flex lg:flex-col lg:px-12 lg:py-14">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-line-strong"
          />
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
            Buat invoice, kirim WhatsApp
          </p>
          <h2 className="mt-4 max-w-[18ch] text-[clamp(28px,3.4vw,42px)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
            Tagih klien tanpa pindah aplikasi.
          </h2>
          <p className="mt-4 max-w-[36ch] text-[15px] leading-relaxed text-ink-3">
            Buat invoice profesional, kirim PDF-nya ke WhatsApp dalam satu
            ketukan. Dibuat untuk freelancer dan UMKM di Indonesia.
          </p>

          <ul className="mt-10 flex flex-col gap-3">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  strokeWidth={1.75}
                />
                <span className="text-[14.5px] text-ink-2">{p}</span>
              </li>
            ))}
          </ul>

          <p className="mt-auto pt-10 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            © 2026 Invoin · Jember, ID
          </p>
        </aside>
      </div>
    </main>
  );
}
