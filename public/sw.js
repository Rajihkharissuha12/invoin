// Minimal pass-through Service Worker for Notaku.
//
// Purpose: satisfy Chrome's PWA installability criteria so Android Chrome
// (and Edge, Samsung Internet) fire `beforeinstallprompt`. Scope dibatasi ke
// root ("/") lewat registrasi di ServiceWorkerRegistrar.tsx; file ini
// ditempatkan di /public/sw.js supaya scope maksimalnya tetap root.
//
// SECURITY NOTE: kita SENGAJA tidak melakukan apa-apa pada `fetch` yang
// menyentuh route berdata user. Jika ke depannya fitur caching ditambahkan:
//   - JANGAN cache request yang path-nya diawali /dashboard, /invoices,
//     /clients, /account, /plans, /help, /auth, atau yang membawa header
//     Authorization / cookies auth.
//   - JANGAN cache response dengan `Cache-Control: no-store`.
// Tujuannya: setelah user logout di device yang dipakai beramai-ramai
// (mis. HP keluarga), tidak ada data invoice yang bisa dibuka ulang dari
// Cache API.
//
// Versioning: bump CACHE_VERSION kalau mulai menambah caching nyata; itu
// memaksa semua PWA ter-install untuk memperbarui diri.

const CACHE_VERSION = "notaku-v1";

// Route-route yang tidak boleh ikut masuk Cache API di masa depan.
// Dicek di dalam fetch handler berikutnya saat caching diaktifkan.
const PRIVATE_PATH_PREFIXES = [
  "/dashboard",
  "/invoices",
  "/clients",
  "/account",
  "/plans",
  "/help",
  "/auth",
];

self.addEventListener("install", (event) => {
  // Activate immediately so the first install prompt is eligible without reload.
  self.skipWaiting();
  event.waitUntil(Promise.resolve());
});

self.addEventListener("activate", (event) => {
  // Clean up any old caches from a prior real-caching version.
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)),
      );
      // Belt-and-braces: setelah user logout di device bersama, service worker
      // tetap bisa punya cached response versi lama. Kosongkan semua pada
      // tiap activation.
      await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

// Fetch handler intentionally minimal: fall through ke jaringan apa adanya.
// Private-path guard di atas belum perlu dipakai sekarang; biarkan explicit
// supaya enhancement caching berikutnya tahu batasannya.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (PRIVATE_PATH_PREFIXES.some((p) => url.pathname.startsWith(p))) {
    // Explicit: lewatkan ke jaringan tanpa menyentuh cache storage.
    return;
  }
});
