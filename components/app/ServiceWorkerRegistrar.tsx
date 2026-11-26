"use client";

import { useEffect } from "react";

/**
 * Registers the minimal pass-through Service Worker at /sw.js.
 *
 * Why: Chrome Android / Edge / Samsung Internet only fire the
 * `beforeinstallprompt` event if the site has a Service Worker registered.
 * Without this, the PWA install button in our UI can't trigger the native
 * install prompt — we fall back to step-by-step instructions, which is UX
 * we want to avoid where the browser supports a real prompt.
 *
 * The SW itself does no caching (see /public/sw.js). The app stays online-only.
 *
 * Safe to render once at the root; subsequent navigations are a no-op.
 */
export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator) ||
      // Chrome refuses SW on non-secure contexts (http://) except localhost.
      (location.protocol !== "https:" && location.hostname !== "localhost")
    ) {
      return;
    }
    // Delay slightly so initial paint isn't blocked by the register call.
    const t = window.setTimeout(() => {
      // Scope dikunci "/" supaya tidak lebih luas dari lokasi file sw.js.
      // updateViaCache: "none" memaksa browser selalu re-fetch sw.js versi
      // terbaru dari jaringan (tidak ambil dari HTTP cache), jadi perubahan
      // kebijakan SW benar-benar dipakai saat kita rilis versi baru.
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Swallow — no SW is fine, we fall back to instructions.
        });
    }, 1500);
    return () => window.clearTimeout(t);
  }, []);

  return null;
}
