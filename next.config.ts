import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// Origin Supabase project untuk gambar yang di-serve via signed URL.
// Fallback wildcard `*.supabase.co` untuk project lain (mis. staging).
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseImgSrc = (() => {
  try {
    if (!supabaseUrl) return "https://*.supabase.co";
    const u = new URL(supabaseUrl);
    return `${u.protocol}//${u.host}`;
  } catch {
    return "https://*.supabase.co";
  }
})();

// Baseline CSP — tightened for production. 'unsafe-inline' only on styles for
// Next inline critical CSS; no 'unsafe-inline' or 'unsafe-eval' on scripts in prod.
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  // img-src di-whitelist ketat: self, data:, blob:, dan HANYA origin Supabase
  // yang kita pakai untuk logo / QRIS / signature (signed URL).
  `img-src 'self' data: blob: ${supabaseImgSrc}`,
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  // Next.js 16 streaming RSC meng-inline script untuk flight data & hydration.
  // Tanpa 'unsafe-inline', inline bootstrap diblokir → komponen 'use client'
  // (Reveal, FAQ, Nav, dll) tidak hydrate dan tampil 'mati'. 'unsafe-eval'
  // sengaja hanya dibolehkan di dev untuk HMR.
  isProd
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
  // Supabase local + hosted auth/storage/realtime
  "connect-src 'self' http://127.0.0.1:54321 http://localhost:54321 ws://127.0.0.1:54321 ws://localhost:54321 https://*.supabase.co wss://*.supabase.co",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  // HSTS: 2 tahun, semua subdomain, preload-ready. Hanya dipasang di prod
  // karena bisa mengunci dev `http://localhost` di browser yang sama.
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

// Wildcards for ngrok tunnel hostnames so dev + server actions work on a phone.
const NGROK_HOSTS = ["*.ngrok-free.app", "*.ngrok.app", "*.ngrok.io", "*.ngrok-free.dev"];

const nextConfig: NextConfig = {
  // Allow dev-server assets (HMR, static) from ngrok — hanya di dev.
  allowedDevOrigins: isProd ? undefined : NGROK_HOSTS,
  experimental: {
    agentFeedback: true,
    // Server Actions have a CSRF check that compares Origin with the app's host.
    // ngrok forwards traffic to the app's local host; allowlist is dev-only.
    // Di production daftar ini KOSONG supaya CSRF bawaan Next menolak origin
    // asing — menutup celah "siapa pun yang pegang subdomain ngrok bisa CSRF
    // user yang login di invoin.app".
    serverActions: {
      allowedOrigins: isProd ? [] : NGROK_HOSTS,
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
