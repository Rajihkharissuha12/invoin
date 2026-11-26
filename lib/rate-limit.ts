import "server-only";
import { headers } from "next/headers";

/**
 * Rate limiter sederhana berbasis in-memory (sliding window, pecahan detik).
 *
 * Trade-off yang kamu TERIMA dengan memakai ini:
 *   - Di deployment serverless (Vercel, Cloudflare), setiap instance punya
 *     Map-nya sendiri. Attacker yang paksa spawn banyak instance bisa
 *     melewatinya. Untuk app skala sekarang ini cukup sebagai pertahanan
 *     dasar; promosikan ke Upstash/Redis saat traffic naik.
 *   - Lost on restart. Window reset tiap cold start.
 *
 * Kapan tetap berguna:
 *   - Menolak user yang nge-spam dari 1 session / 1 tab di 1 instance.
 *   - Mengerem resend email & bulk writes dari client yang buggy.
 */

type Entry = { count: number; windowStart: number };

const buckets = new Map<string, Entry>();

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

export function hitRateLimit(
  key: string,
  limit: number,
  windowSec: number,
): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const e = buckets.get(key);
  if (!e || now - e.windowStart >= windowMs) {
    buckets.set(key, { count: 1, windowStart: now });
    return { ok: true, remaining: limit - 1 };
  }
  if (e.count >= limit) {
    const retryAfterSec = Math.ceil((windowMs - (now - e.windowStart)) / 1000);
    return { ok: false, retryAfterSec };
  }
  e.count += 1;
  return { ok: true, remaining: limit - e.count };
}

/**
 * Ambil pengenal kasar dari request Next: IP pertama di X-Forwarded-For,
 * fallback X-Real-IP, lalu Host. Jangan dipakai untuk audit — hanya untuk
 * memperlambat spam dari satu asal.
 */
export async function clientKey(): Promise<string> {
  const h = await headers();
  const xff = h.get("x-forwarded-for");
  const ip = (xff?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
  if (ip) return `ip:${ip}`;
  return `host:${h.get("host") ?? "unknown"}`;
}

/** Garbage-collect sisa window yang sudah expired. Dipanggil opportunistic. */
function sweep() {
  const now = Date.now();
  for (const [k, v] of buckets) {
    if (now - v.windowStart > 60 * 60 * 1000) buckets.delete(k);
  }
}
// Sweep setiap ~15 menit kalau proses tetap hidup (serverless: no-op).
if (typeof setInterval !== "undefined") {
  setInterval(sweep, 15 * 60 * 1000).unref?.();
}
