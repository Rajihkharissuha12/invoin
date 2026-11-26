"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient as createSupabase } from "@/lib/supabase/server";
import { normalizeWhatsapp } from "@/lib/calc";
import { createClientSchema } from "@/lib/validators/client";
import { clientKey, hitRateLimit } from "@/lib/rate-limit";

export type NewClientState = {
  ok?: boolean;
  fieldErrors?: Partial<Record<"name" | "whatsapp" | "notes", string>>;
  formError?: string;
  values?: { name: string; whatsapp: string; notes: string };
};

function raw(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

export async function createClientAction(
  _prev: NewClientState,
  formData: FormData,
): Promise<NewClientState> {
  const values = {
    name: raw(formData, "name"),
    whatsapp: raw(formData, "whatsapp"),
    notes: raw(formData, "notes"),
  };

  const normalizedWa = normalizeWhatsapp(values.whatsapp);
  if (!normalizedWa) {
    return {
      ok: false,
      fieldErrors: {
        whatsapp: "Nomor WhatsApp belum benar. Contoh: 081234567890",
      },
      values,
    };
  }

  const parsed = createClientSchema.safeParse({
    name: values.name,
    whatsapp: normalizedWa,
    notes: values.notes,
  });
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    return {
      ok: false,
      fieldErrors: {
        name: flat.fieldErrors.name?.[0],
        whatsapp: flat.fieldErrors.whatsapp?.[0],
        notes: flat.fieldErrors.notes?.[0],
      },
      values,
    };
  }

  const rl = hitRateLimit(`create-client:${await clientKey()}`, 30, 300);
  if (!rl.ok) {
    return { ok: false, formError: "Terlalu banyak permintaan. Tunggu sebentar.", values };
  }

  const supabase = await createSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, formError: "Sesi berakhir. Silakan masuk lagi.", values };
  }

  const { error } = await supabase.from("clients").insert({
    user_id: user.id,
    name: parsed.data.name,
    whatsapp: parsed.data.whatsapp,
    notes: parsed.data.notes,
  });

  if (error) {
    return {
      ok: false,
      formError: "Gagal menyimpan klien. Coba lagi.",
      values,
    };
  }

  revalidatePath("/clients");
  revalidatePath("/invoices/new");
  redirect("/clients");
}
