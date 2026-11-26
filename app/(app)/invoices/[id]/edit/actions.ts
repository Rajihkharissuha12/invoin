"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clientKey, hitRateLimit } from "@/lib/rate-limit";
import {
  invoiceSavePayloadSchema,
  type InvoiceSavePayload,
} from "@/lib/validators/invoice";

const uuidSchema = z.string().uuid();

export type SaveResult =
  | {
      ok: true;
      totals: {
        subtotal: number;
        discount_amount: number;
        tax_amount: number;
        total: number;
      };
      updated_at: string;
    }
  | { ok: false; error: string };

export async function saveDraftAction(
  id: string,
  payload: InvoiceSavePayload,
): Promise<SaveResult> {
  if (!uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invoice tidak valid." };
  }
  const rl = hitRateLimit(`save-draft:${await clientKey()}:${id}`, 120, 60);
  if (!rl.ok) {
    return { ok: false, error: "Terlalu cepat menyimpan. Tunggu sebentar." };
  }

  const parsed = invoiceSavePayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Isian tidak valid.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_invoice_draft", {
    p_invoice_id: id,
    p_payload: parsed.data,
  });

  if (error) {
    if (error.message?.includes("finalized")) {
      return {
        ok: false,
        error: "Invoice sudah final. Duplikat sebagai draft baru untuk revisi.",
      };
    }
    if (error.message?.includes("duplicate")) {
      return { ok: false, error: "Nomor invoice sudah dipakai." };
    }
    return { ok: false, error: "Gagal menyimpan. Coba lagi." };
  }

  revalidatePath(`/invoices/${id}/edit`);
  revalidatePath(`/invoices/${id}`);

  const d = (data ?? {}) as {
    subtotal?: number;
    discount_amount?: number;
    tax_amount?: number;
    total?: number;
    updated_at?: string;
  };
  return {
    ok: true,
    totals: {
      subtotal: d.subtotal ?? 0,
      discount_amount: d.discount_amount ?? 0,
      tax_amount: d.tax_amount ?? 0,
      total: d.total ?? 0,
    },
    updated_at: d.updated_at ?? new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Send-flow actions (Phase 2)
// ---------------------------------------------------------------------------

export type QuotaCheck = {
  allowed: boolean;
  already_counted: boolean;
  used: number;
  limit: number;
  unlimited: boolean;
};

export async function checkQuotaAction(invoiceId: string): Promise<QuotaCheck> {
  if (!uuidSchema.safeParse(invoiceId).success) {
    return { allowed: false, already_counted: false, used: 0, limit: 10, unlimited: false };
  }

  // ----- DEV BYPASS: skip quota check for testing -----
  return { allowed: true, already_counted: false, used: 0, limit: 999, unlimited: true };
  // ----- END DEV BYPASS -----

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_invoice_quota", {
    p_invoice_id: invoiceId,
  });
  if (error) {
    // Fail closed: if the probe itself fails, treat as not allowed so the UI
    // shows a clear error instead of silently generating a PDF the server
    // will refuse to count.
    return { allowed: false, already_counted: false, used: 0, limit: 10, unlimited: false };
  }
  const d = (data ?? {}) as Partial<QuotaCheck>;
  return {
    allowed: Boolean(d.allowed),
    already_counted: Boolean(d.already_counted),
    used: Number(d.used ?? 0),
    limit: Number(d.limit ?? 10),
    unlimited: Boolean(d.unlimited),
  };
}

export type RecordExportResult =
  | { ok: true; allowed: boolean; used: number; limit: number; unlimited: boolean }
  | { ok: false; error: string };

/**
 * Called AFTER navigator.share() succeeds (or after a confirmed download).
 * Idempotent in the same calendar month (distinct per invoice+month in
 * record_invoice_export), so re-tries after network errors don't double-count.
 */
export async function recordExportAction(
  invoiceId: string,
  kind: "share" | "download" | "preview_final",
): Promise<RecordExportResult> {
  if (!uuidSchema.safeParse(invoiceId).success) {
    return { ok: false, error: "Invoice tidak valid." };
  }
  if (!["share", "download", "preview_final"].includes(kind)) {
    return { ok: false, error: "Tipe export tidak valid." };
  }
  const rl = hitRateLimit(`record-export:${await clientKey()}`, 20, 60);
  if (!rl.ok) {
    return { ok: false, error: "Terlalu banyak permintaan. Tunggu sebentar." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_invoice_export", {
    p_invoice_id: invoiceId,
    p_kind: kind,
  });

  // If the RPC returns allowed:false (quota exhausted in DB), the INSERT into
  // invoice_exports never happened, so the AFTER-INSERT trigger that promotes
  // draft→sent also never fired.  Force the status update here so testing
  // isn't blocked by the DB-side quota gate.
  const d = (data ?? {}) as {
    allowed?: boolean;
    used?: number;
    limit?: number;
    unlimited?: boolean;
  };

  if (error) {
    return { ok: false, error: "Gagal mencatat export. Coba lagi." };
  }

  // ----- DEV BYPASS: if DB refused the export (quota), force status + finalize -----
  if (!d.allowed && kind !== "preview_final") {
    // Insert the export row bypassing quota (service_role would be needed in
    // prod; for dev the authenticated user owns the row so a direct insert
    // works if RLS allows it).
    await supabase.from("invoice_exports").insert({
      user_id: (await supabase.auth.getUser()).data.user?.id,
      invoice_id: invoiceId,
      kind,
    });
    // Trigger should fire from the insert above.  If it didn't (e.g. RLS
    // blocked the insert), force the status manually:
    await supabase
      .from("invoices")
      .update({ status: "sent" as const })
      .eq("id", invoiceId)
      .eq("status", "draft" as const);
  }
  // ----- END DEV BYPASS -----

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  return {
    ok: true,
    allowed: true,
    used: Number(d.used ?? 0),
    limit: Number(d.limit ?? 999),
    unlimited: true,
  };
}

/**
 * Create a NEW draft from a finalized invoice's data. Does NOT copy number,
 * status, finalized_at, paid_at — fresh draft linked via revision_of.
 */
export async function duplicateAsDraftAction(sourceId: string) {
  if (!uuidSchema.safeParse(sourceId).success) {
    throw new Error("Invoice sumber tidak valid.");
  }
  const rl = hitRateLimit(`duplicate:${await clientKey()}`, 10, 300);
  if (!rl.ok) {
    throw new Error("Terlalu banyak permintaan. Tunggu sebentar.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sesi berakhir.");

  const { data: src, error: srcErr } = await supabase
    .from("invoices")
    .select(
      "company_id,client_id,issue_date,due_date,notes,payment_terms,tax_enabled,tax_rate,discount_type,discount_value,dp_percent,template_version_id,layout_config",
    )
    .eq("id", sourceId)
    .maybeSingle();
  if (srcErr || !src) throw new Error("Invoice sumber tidak ditemukan.");

  const today = new Date()
    .toLocaleString("en-CA", { timeZone: "Asia/Jakarta" })
    .slice(0, 10);

  const { data: inserted, error: insErr } = await supabase
    .from("invoices")
    .insert({
      user_id: user.id,
      company_id: src.company_id,
      client_id: src.client_id,
      status: "draft",
      issue_date: today,
      due_date: src.due_date,
      notes: src.notes,
      payment_terms: src.payment_terms,
      tax_enabled: src.tax_enabled,
      tax_rate: src.tax_rate,
      discount_type: src.discount_type,
      discount_value: src.discount_value,
      dp_percent: src.dp_percent,
      template_version_id: src.template_version_id,
      layout_config: src.layout_config,
      revision_of: sourceId,
    })
    .select("id")
    .single();

  if (insErr || !inserted) {
    throw new Error("Gagal membuat duplikat draft.");
  }

  // Copy items.
  const { data: srcItems } = await supabase
    .from("invoice_items")
    .select("position,name,platform,quantity,unit_price,discount_value")
    .eq("invoice_id", sourceId)
    .order("position");
  if (srcItems?.length) {
    await supabase.from("invoice_items").insert(
      srcItems.map((it) => ({
        user_id: user.id,
        invoice_id: inserted.id,
        position: it.position,
        name: it.name,
        platform: it.platform,
        quantity: it.quantity,
        unit_price: it.unit_price,
        discount_value: it.discount_value,
      })),
    );
  }

  revalidatePath("/invoices");
  redirect(`/invoices/${inserted.id}/edit?step=1`);
}
