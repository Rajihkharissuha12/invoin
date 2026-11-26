"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

const links = [
  { href: "#fitur", label: "Fitur" },
  { href: "#cara", label: "Cara Kerja" },
  { href: "#faq", label: "FAQ" },
];

export default function Nav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const body = document.body;
    if (open) body.style.overflow = "hidden";
    else body.style.overflow = "";
    return () => {
      body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-md">
      <nav
        aria-label="Primary"
        className="mx-auto flex h-14 w-full max-w-[1120px] items-center justify-between px-5 sm:h-16 sm:px-8"
      >
        <Link
          href="/"
          className="group inline-flex items-center gap-2"
          aria-label="Invoin beranda"
        >
          <Image
            src="/icon.svg"
            alt=""
            aria-hidden
            width={28}
            height={28}
            className="h-7 w-7 rounded-md"
            priority
          />
          <span className="text-[17px] font-bold tracking-[-0.02em] text-ink">
            Invoin
          </span>
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className="inline-flex h-11 items-center rounded-md px-3 text-[14.5px] text-ink-3 transition-colors hover:text-ink"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1">
          <Link
            href="/login"
            className="hidden h-10 items-center rounded-md border border-line-strong bg-paper px-4 text-[14.5px] font-medium text-ink transition-colors hover:border-ink hover:bg-paper-2 md:inline-flex"
          >
            Masuk
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-md bg-ink px-4 text-[14.5px] font-medium text-paper transition-colors hover:bg-ink-2 md:hidden"
          >
            Masuk
          </Link>

          <button
            type="button"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-ink md:hidden"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <X className="h-5 w-5" strokeWidth={1.75} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </nav>

      {open && (
        <div
          id="mobile-menu"
          className="border-t border-line/80 bg-paper md:hidden"
        >
          <ul className="mx-auto flex w-full max-w-[1120px] flex-col gap-1 px-4 py-3">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center rounded-md px-3 text-[15px] text-ink transition-colors hover:bg-paper-2"
                >
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="mt-1 flex h-12 items-center justify-center rounded-md border border-line-strong bg-paper px-4 text-[15px] font-medium text-ink"
              >
                Masuk
              </Link>
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
