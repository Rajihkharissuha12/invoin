"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientKey, hitRateLimit } from "@/lib/rate-limit";

export type ActionResult =
  | { ok: true }
  | { ok: false; error: string };

const uuidSchema = z.string().uuid();

function jakartaNow(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
}

/**
 * Mark an invoice as paid. Reminder: iflue does NOT verify the transfer;
 * this is just recording the user's assertion that money has arrived.
 * `paidOn` is a date string (YYYY-MM-DD) the user picks, defaulting to today.
 */
export async function markPaidAction(
  id: string,
  paidOn?: string,
): Promise<ActionResult> {
  if (!uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invoice tidak valid." };
  }

  const rl = hitRateLimit(`mark-paid:${await clientKey()}`, 30, 60);
  if (!rl.ok) {
    return { ok: false, error: "Terlalu banyak permintaan. Tunggu sebentar." };
  }

  let paid_at: string | null = null;
  if (paidOn && /^\d{4}-\d{2}-\d{2}$/.test(paidOn)) {
    // Treat as end-of-day Asia/Jakarta so same-day picks never land in the future.
    const dt = new Date(`${paidOn}T23:59:00+07:00`);
    if (isNaN(dt.getTime())) return { ok: false, error: "Tanggal bayar tidak valid." };
    if (dt > jakartaNow()) {
      return { ok: false, error: "Tanggal bayar tidak boleh di masa depan." };
    }
    paid_at = dt.toISOString();
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("invoices")
    .update(paid_at ? { status: "paid", paid_at } : { status: "paid" })
    .eq("id", id);

  if (error) {
    if (error.message?.toLowerCase().includes("future")) {
      return { ok: false, error: "Tanggal bayar tidak boleh di masa depan." };
    }
    if (error.message?.toLowerCase().includes("invalid invoice status transition")) {
      return {
        ok: false,
        error: "Invoice belum terkirim. Kirim dulu sebelum menandai lunas.",
      };
    }
    return { ok: false, error: "Gagal memperbarui invoice. Coba lagi." };
  }

  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Undo a "mark paid". Transitions paid -> sent, clearing paid_at. */
export async function unmarkPaidAction(id: string): Promise<ActionResult> {
  if (!uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invoice tidak valid." };
  }
  const rl = hitRateLimit(`unmark-paid:${await clientKey()}`, 30, 60);
  if (!rl.ok) {
    return { ok: false, error: "Terlalu banyak permintaan. Tunggu sebentar." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("invoices")
    .update({ status: "sent" })
    .eq("id", id);
  if (error) {
    return { ok: false, error: "Gagal membatalkan tanda lunas." };
  }
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  return { ok: true };
}
