"use client";

import { useState } from "react";
import { Plus, Minus } from "lucide-react";
import { faqs } from "@/lib/content/faqs";

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="border-b border-line"
    >
      <div className="mx-auto grid w-full max-w-[1120px] grid-cols-1 gap-y-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-12 lg:gap-x-16 lg:py-28">
        <div className="lg:col-span-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
            FAQ
          </p>
          <h2
            id="faq-title"
            className="mt-3 text-[clamp(26px,3.6vw,38px)] font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          >
            Pertanyaan yang sering muncul.
          </h2>
          <p className="mt-4 max-w-[36ch] text-[14.5px] leading-relaxed text-ink-3">
            Belum terjawab di sini? Hubungi kami di Instagram{" "}
            <a
              href="https://instagram.com/aisolusimuda"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-ink underline decoration-line-strong decoration-1 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
            >
              @aisolusimuda
            </a>
            .
          </p>
        </div>

        <ul className="divide-y divide-line lg:col-span-8">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <li key={f.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${i}`}
                  id={`faq-trigger-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-6 py-5 text-left text-ink transition-colors hover:text-accent"
                >
                  <span className="text-[16px] font-semibold tracking-[-0.01em] sm:text-[17px]">
                    {f.q}
                  </span>
                  <span
                    aria-hidden
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink transition-colors"
                  >
                    {isOpen ? (
                      <Minus className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Plus className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </span>
                </button>
                <div
                  role="region"
                  aria-labelledby={`faq-trigger-${i}`}
                  id={`faq-panel-${i}`}
                  hidden={!isOpen}
                  className="pb-6 pr-12 text-[14.5px] leading-relaxed text-ink-3"
                >
                  {f.a}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
