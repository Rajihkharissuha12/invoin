import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";

const INSTAGRAM_HANDLE = "aisolusimuda";
const INSTAGRAM_URL = `https://instagram.com/${INSTAGRAM_HANDLE}`;

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

const productLinks = [
  { href: "#fitur", label: "Fitur" },
  { href: "#cara", label: "Cara Kerja" },
  { href: "#faq", label: "FAQ" },
];

const supportLinks = [
  { href: INSTAGRAM_URL, label: "Hubungi kami", external: true },
  { href: "/login", label: "Masuk" },
  { href: "/register", label: "Daftar" },
];

const legalLinks = [
  { href: "/privacy", label: "Kebijakan Privasi" },
  { href: "/terms", label: "Syarat & Ketentuan" },
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto w-full max-w-[1120px] px-5 py-14 sm:px-8 sm:py-16">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4 lg:gap-x-16">
          <div className="col-span-2 sm:col-span-1">
            <Link
              href="/"
              className="inline-flex items-center gap-2"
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
            <p className="mt-4 max-w-[34ch] text-[13.5px] leading-relaxed text-ink-3">
              Invoice profesional siap kirim ke WhatsApp dalam hitungan detik.
              Dibuat untuk freelancer dan UMKM Indonesia.
            </p>
            <ul className="mt-5 space-y-2 text-[12.5px] text-ink-3">
              <li className="inline-flex items-center gap-1.5">
                <MapPin
                  aria-hidden
                  className="h-3.5 w-3.5 text-muted"
                  strokeWidth={1.75}
                />
                Jember, Indonesia
              </li>
              <li>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"
                >
                  <InstagramIcon className="h-3.5 w-3.5 text-muted" />
                  @{INSTAGRAM_HANDLE}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              Produk
            </h3>
            <ul className="mt-4 space-y-2.5">
              {productLinks.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    className="text-[13.5px] text-ink-3 transition-colors hover:text-ink"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              Dukungan
            </h3>
            <ul className="mt-4 space-y-2.5">
              {supportLinks.map((l) =>
                l.external ? (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[13.5px] text-ink-3 transition-colors hover:text-ink"
                    >
                      {l.label}
                    </a>
                  </li>
                ) : (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="text-[13.5px] text-ink-3 transition-colors hover:text-ink"
                    >
                      {l.label}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              Legal
            </h3>
            <ul className="mt-4 space-y-2.5">
              {legalLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-[13.5px] text-ink-3 transition-colors hover:text-ink"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            © 2026 Invoin. Semua hak dilindungi.
          </p>
          <p className="text-[12.5px] text-ink-3">
            Dibuat di Jember untuk pelaku usaha Indonesia.
          </p>
        </div>
      </div>
    </footer>
  );
}
