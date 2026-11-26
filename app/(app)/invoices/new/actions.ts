"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientKey, hitRateLimit } from "@/lib/rate-limit";

const uuidSchema = z.string().uuid();

/**
 * Creates a fresh draft invoice and redirects to the wizard.
 * Draft starts with: the user's most recently-used company (or the first one),
 * and the client the caller picked (step 1 is actually "who" — if we don't have
 * a client yet we still create the draft once the user picks one).
 *
 * A draft WITHOUT a client_id is schema-invalid (client_id is NOT NULL), so we
 * refuse to create the row until a client is picked. The route page handles
 * the "no client yet" case by showing the client picker first.
 */
export async function createDraftWithClient(clientId: string, companyId?: string) {
  if (!uuidSchema.safeParse(clientId).success) {
    throw new Error("Klien tidak valid.");
  }
  if (companyId && !uuidSchema.safeParse(companyId).success) {
    throw new Error("Profil bisnis tidak valid.");
  }

  const rl = hitRateLimit(`create-draft:${await clientKey()}`, 30, 300);
  if (!rl.ok) {
    throw new Error("Terlalu banyak permintaan. Tunggu sebentar.");
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("Sesi berakhir. Silakan masuk lagi.");
  }

  let resolvedCompanyId = companyId;
  if (!resolvedCompanyId) {
    // Pick the user's most recent company. (If they have none, the page redirects
    // them to create one before reaching this action.)
    const { data: companies } = await supabase
      .from("companies")
      .select("id")
      .order("created_at", { ascending: false })
      .limit(1);
    resolvedCompanyId = companies?.[0]?.id;
  }
  if (!resolvedCompanyId) {
    throw new Error("Belum ada profil bisnis. Buat dulu di Akun.");
  }

  const today = new Date()
    .toLocaleString("en-CA", { timeZone: "Asia/Jakarta" })
    .slice(0, 10);

  const { data: inserted, error } = await supabase
    .from("invoices")
    .insert({
      user_id: user.id,
      company_id: resolvedCompanyId,
      client_id: clientId,
      status: "draft",
      issue_date: today,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    // Jangan echo pesan DB ke client — bisa membocorkan struktur.
    throw new Error("Gagal membuat draft invoice. Coba lagi.");
  }
  redirect(`/invoices/${inserted.id}/edit?step=1`);
}
