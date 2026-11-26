"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  companyProfileSchema,
  formatBankAccount,
} from "@/lib/validators/company";

export type BusinessState = {
  ok?: boolean;
  fieldErrors?: Partial<
    Record<
      | "name"
      | "address"
      | "npwp"
      | "bank_name"
      | "bank_number"
      | "bank_holder"
      | "invoice_prefix"
      | "wa_template",
      string
    >
  >;
  formError?: string;
  values?: {
    name: string;
    address: string;
    npwp: string;
    bank_name: string;
    bank_number: string;
    bank_holder: string;
    invoice_prefix: string;
    wa_template: string;
  };
};

function raw(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

export async function saveBusinessProfileAction(
  _prev: BusinessState,
  formData: FormData,
): Promise<BusinessState> {
  const values = {
    name: raw(formData, "name"),
    address: raw(formData, "address"),
    npwp: raw(formData, "npwp"),
    bank_name: raw(formData, "bank_name"),
    bank_number: raw(formData, "bank_number"),
    bank_holder: raw(formData, "bank_holder"),
    invoice_prefix: raw(formData, "invoice_prefix"),
    wa_template: raw(formData, "wa_template"),
  };

  const parsed = companyProfileSchema.safeParse(values);
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    return {
      ok: false,
      fieldErrors: {
        name: flat.fieldErrors.name?.[0],
        address: flat.fieldErrors.address?.[0],
        npwp: flat.fieldErrors.npwp?.[0],
        bank_name: flat.fieldErrors.bank_name?.[0],
        bank_number: flat.fieldErrors.bank_number?.[0],
        bank_holder: flat.fieldErrors.bank_holder?.[0],
        invoice_prefix: flat.fieldErrors.invoice_prefix?.[0],
        wa_template: flat.fieldErrors.wa_template?.[0],
      },
      values,
    };
  }

  const bank_account = formatBankAccount({
    bank: parsed.data.bank_name,
    number: parsed.data.bank_number,
    holder: parsed.data.bank_holder,
  });

  if (bank_account && bank_account.length > 200) {
    return {
      ok: false,
      fieldErrors: {
        bank_holder:
          "Total rekening terlalu panjang. Persingkat salah satu bagian.",
      },
      values,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, formError: "Sesi berakhir. Silakan masuk lagi.", values };
  }

  const { data: existing } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const payload = {
    name: parsed.data.name,
    address: parsed.data.address,
    npwp: parsed.data.npwp,
    bank_account,
    invoice_prefix: parsed.data.invoice_prefix,
    wa_template: parsed.data.wa_template,
  };

  const { error } = existing
    ? await supabase.from("companies").update(payload).eq("id", existing.id)
    : await supabase.from("companies").insert({ ...payload, user_id: user.id });

  if (error) {
    return {
      ok: false,
      formError: "Gagal menyimpan profil bisnis. Coba lagi.",
      values,
    };
  }

  revalidatePath("/account/business");
  revalidatePath("/account");
  revalidatePath("/invoices/new");
  return { ok: true, values };
}
