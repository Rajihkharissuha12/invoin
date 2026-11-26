import "server-only";
import { headers } from "next/headers";

// Production: sumber kebenaran origin dibaca dari env, BUKAN dari header request.
// Set APP_URL (atau NEXT_PUBLIC_SITE_URL) ke "https://invoin.app" di deployment.
const CONFIGURED_URL = process.env.APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL;

// Suffix host yang diterima di dev. Daftar ini harus selaras dengan
// `NGROK_HOSTS` di next.config.ts.
const DEV_HOST_SUFFIXES = [
  ".ngrok-free.app",
  ".ngrok.app",
  ".ngrok.io",
  ".ngrok-free.dev",
];

function parseConfigured(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

function isAllowedDevHost(rawHost: string): boolean {
  const host = rawHost.split(":")[0].toLowerCase();
  if (host === "localhost" || host === "127.0.0.1") return true;
  return DEV_HOST_SUFFIXES.some((s) => host.endsWith(s));
}

/**
 * Origin aman untuk dipakai membangun URL yang DIKIRIM KE USER
 * (misalnya `emailRedirectTo` pada Supabase Auth).
 *
 * Aturan:
 *   1. Jika `APP_URL` / `NEXT_PUBLIC_SITE_URL` diset, pakai nilai itu.
 *      Header request sepenuhnya diabaikan. Ini menutup celah
 *      host-header injection pada flow email confirmation / reset.
 *   2. Jika env tidak diset (kondisi dev lokal), baru lihat Host /
 *      X-Forwarded-Host, tapi HANYA jika host-nya cocok dengan
 *      daftar aman (localhost, 127.0.0.1, subdomain ngrok).
 *   3. Jika tidak ada yang cocok, fallback ke "http://localhost:3000".
 *      Kita TIDAK PERNAH mempercayai host yang tidak dikenal.
 */
export async function getAppOrigin(): Promise<string> {
  if (CONFIGURED_URL) {
    const parsed = parseConfigured(CONFIGURED_URL);
    if (parsed) return parsed;
  }

  const h = await headers();
  const rawHost = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  if (!rawHost || !isAllowedDevHost(rawHost)) {
    return "http://localhost:3000";
  }

  const proto =
    h.get("x-forwarded-proto") ??
    (rawHost.startsWith("localhost") || rawHost.startsWith("127.")
      ? "http"
      : "https");
  return `${proto}://${rawHost}`;
}
