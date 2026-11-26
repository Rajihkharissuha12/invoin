import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Quota } from "./types";

/**
 * Calls public.get_invoice_quota() — RPC returns {used, limit, unlimited}.
 * Falls back to a safe default when the function isn't available in dev.
 */
export async function getQuota(): Promise<Quota> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_invoice_quota");
  if (error) {
    // Dev fallback — avoid breaking the page if the RPC isn't deployed.
    return { used: 0, limit: 10, unlimited: false };
  }
  if (typeof data === "object" && data !== null) {
    const d = data as Partial<Quota>;
    return {
      used: Number(d.used ?? 0),
      limit: Number(d.limit ?? 10),
      unlimited: Boolean(d.unlimited),
    };
  }
  return { used: 0, limit: 10, unlimited: false };
}
