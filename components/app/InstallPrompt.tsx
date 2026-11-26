"use client";

import { useEffect, useState } from "react";
import { X, Share, Plus, Download, MoreVertical } from "lucide-react";

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISSED_KEY = "invoin.install.dismissed.v1";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    nav.standalone === true
  );
}

function detectPlatform(): "ios" | "android" | "desktop-safari" | "desktop" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return "ios";
  if (/Android/.test(ua)) return "android";
  if (/Mac|Windows|Linux/.test(ua) && !/Mobi/.test(ua)) {
    // Desktop Safari: UA contains "Safari" and NOT "Chrome"/"Edg"/"OPR".
    const isSafari = /Safari\//.test(ua) && !/(Chrome|Chromium|Edg|OPR)\//.test(ua);
    return isSafari ? "desktop-safari" : "desktop";
  }
  return "other";
}

function canUseWebShare(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  );
}

function openNativeShare() {
  try {
    void navigator.share({
      url: window.location.href,
      title: document.title || "Invoin",
    });
  } catch {
    // Older Safari may not accept the data shape — ignore silently; the
    // instructions below the button still cover the manual path.
  }
}

export default function InstallPrompt() {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<
    "ios" | "android" | "desktop-safari" | "desktop" | "other"
  >("other");
  const [bip, setBip] = useState<BIPEvent | null>(null);
  const [iosSheet, setIosSheet] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    let dismissed = false;
    try {
      dismissed = window.localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {}
    if (dismissed) return;
    const p = detectPlatform();
    // Client-only platform detection on mount — intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlatform(p);
    if (p === "ios" || p === "android" || p === "desktop-safari") {
      setOpen(true);
    }
    const onBip = (e: Event) => {
      e.preventDefault();
      setBip(e as BIPEvent);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {}
    setOpen(false);
  }

  async function handleInstall() {
    // Chromium path: native install prompt.
    if (bip) {
      await bip.prompt();
      const choice = await bip.userChoice;
      if (choice.outcome === "accepted") dismiss();
      return;
    }
    // macOS Safari only: the macOS share sheet triggered by navigator.share
    // DOES include "Add to Dock" on Sonoma+. iOS Safari's web-share sheet
    // (confirmed empirically) does NOT include "Add to Home Screen" — that
    // option only appears when the share is triggered from Safari's own
    // toolbar button. So for iOS we go straight to the instructions sheet.
    if (platform === "desktop-safari" && canUseWebShare()) {
      openNativeShare();
      return;
    }
    // Fallback: step-by-step instructions (iOS Safari lives here).
    setIosSheet(true);
  }

  if (!open) return null;

  return (
    <>
      <section
        aria-label="Pasang Invoin ke layar utama"
        className="relative overflow-hidden rounded-xl border border-accent/25 bg-accent/5 p-4 sm:p-5"
      >
        <button
          type="button"
          aria-label="Tutup"
          onClick={dismiss}
          className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-md text-ink-3 active:bg-paper-2"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>

        <div className="flex items-start gap-3 pr-10">
          <span
            aria-hidden
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-ink text-paper"
          >
            <span className="text-[14px] font-bold leading-none">N</span>
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[14.5px] font-semibold tracking-[-0.01em] text-ink">
              Pasang di layar utama
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">
              {platform === "ios"
                ? "Buka seperti aplikasi — tanpa bar Safari."
                : platform === "desktop-safari"
                  ? "Tambahkan Invoin ke Dock macOS."
                  : "Buat shortcut Invoin supaya lebih cepat dibuka."}
            </p>
            <button
              type="button"
              onClick={handleInstall}
              className="mt-3 inline-flex h-11 items-center gap-2 rounded-md bg-ink px-4 text-[13.5px] font-semibold text-paper active:scale-[0.98]"
            >
              {platform === "ios" ? (
                <>
                  <Share className="h-3.5 w-3.5" strokeWidth={2} />
                  Lihat caranya
                </>
              ) : platform === "desktop-safari" ? (
                <>
                  <Share className="h-3.5 w-3.5" strokeWidth={2} />
                  Buka menu Share
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" strokeWidth={2} />
                  Pasang
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {iosSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px]"
          onClick={() => setIosSheet(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cara pasang"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] rounded-t-2xl border border-line bg-paper text-ink"
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <div className="flex justify-center pb-2 pt-3">
              <span aria-hidden className="h-1 w-10 rounded-full bg-line-strong" />
            </div>
            <div className="px-5 pb-5">
              <h3 className="text-[16px] font-semibold tracking-[-0.01em]">
                {platform === "desktop-safari"
                  ? "Pasang Invoin di Mac"
                  : platform === "android"
                    ? "Pasang Invoin di Android"
                    : "Pasang Invoin di iPhone"}
              </h3>
              <p className="mt-1 text-[13px] text-ink-3">
                {platform === "desktop-safari"
                  ? "Lewat menu Share Safari — satu klik dari sini."
                  : platform === "android"
                    ? "Dua langkah lewat menu Chrome."
                    : "Dua langkah di Safari."}
              </p>

              {/* macOS Safari: tombol langsung buka share sheet macOS yang
                  memang menampilkan "Add to Dock" (Sonoma+). */}
              {platform === "desktop-safari" && canUseWebShare() && (
                <button
                  type="button"
                  onClick={() => {
                    openNativeShare();
                    setIosSheet(false);
                  }}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink text-[14.5px] font-semibold text-paper active:scale-[0.99]"
                >
                  <Share className="h-4 w-4" strokeWidth={2} />
                  Buka menu Share sekarang
                </button>
              )}

              {/* iOS Safari: jujur bahwa web-share tidak bisa trigger Add to
                  Home Screen — user harus pakai tombol share di toolbar Safari. */}
              {platform === "ios" && (
                <div className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2.5 text-[12.5px] leading-relaxed text-ink-2 dark:border-amber-400/30 dark:bg-amber-400/5">
                  Pakai tombol Share{" "}
                  <span className="mx-0.5 inline-flex h-4 w-4 translate-y-0.5 items-center justify-center rounded-sm border border-ink-3">
                    <Share className="h-2.5 w-2.5" strokeWidth={2} />
                  </span>{" "}
                  di <strong>toolbar bawah Safari</strong> (bukan tombol di
                  aplikasi ini). Apple hanya izinkan Add to Home Screen dari
                  tombol itu.
                </div>
              )}

              {platform === "android" && (
                <div className="mt-4 rounded-md border border-line bg-paper-2/60 px-3 py-2.5 text-[12.5px] leading-relaxed text-ink-2">
                  Chrome biasanya menawarkan install otomatis. Kalau belum
                  muncul, lakukan manual di menu Chrome.
                </div>
              )}

              <ol className="mt-4 space-y-3">
                {/* Step 1 */}
                <li className="flex items-start gap-3 rounded-md border border-line bg-paper-2/60 px-3 py-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-paper">
                    {platform === "android" ? (
                      <MoreVertical className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Share className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 text-[13.5px]">
                    <p className="font-semibold text-ink">
                      {platform === "android"
                        ? "1. Buka menu Chrome"
                        : "1. Buka menu Share Safari"}
                    </p>
                    <p className="text-ink-3">
                      {platform === "desktop-safari"
                        ? "Klik tombol “Buka menu Share” di atas, atau menu bar: File → Share."
                        : platform === "android"
                          ? "Tap ikon tiga titik di pojok kanan atas Chrome."
                          : "Tap ikon kotak-dengan-panah-ke-atas di toolbar bawah Safari (sebelah address bar)."}
                    </p>
                  </div>
                </li>
                {/* Step 2 */}
                <li className="flex items-start gap-3 rounded-md border border-line bg-paper-2/60 px-3 py-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-paper">
                    {platform === "android" ? (
                      <Download className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Plus className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 text-[13.5px]">
                    <p className="font-semibold text-ink">
                      {platform === "desktop-safari"
                        ? "2. Pilih “Add to Dock”"
                        : platform === "android"
                          ? "2. Pilih “Install app” atau “Add to Home screen”"
                          : "2. Scroll ke “Tambahkan ke Layar Utama”"}
                    </p>
                    <p className="text-ink-3">
                      {platform === "desktop-safari"
                        ? "Invoin akan muncul di Dock Mac seperti aplikasi asli."
                        : platform === "android"
                          ? "Invoin muncul di layar utama HP seperti aplikasi asli. Jalan lebih mulus, tanpa address bar Chrome."
                          : "Daftar aksi digulir ke bawah sampai ketemu. Tap, lalu Tambah di pojok kanan atas."}
                    </p>
                  </div>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setIosSheet(false)}
                className="mt-5 flex h-11 w-full items-center justify-center rounded-md border border-line-strong bg-paper text-[14px] font-medium text-ink active:bg-paper-2"
              >
                Oke, mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
