import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import TopBar from "@/components/app/TopBar";
import { parseBankAccount } from "@/lib/validators/company";
import BusinessForm from "./BusinessForm";

export const metadata: Metadata = {
  title: "Profil bisnis",
  description: "Nama, alamat, dan rekening yang muncul di invoice kamu.",
};

export const instant = false;

export default async function BusinessProfilePage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const displayName =
    (user?.user_metadata?.display_name as string | undefined) || null;

  const { data: company } = await supabase
    .from("companies")
    .select("name,address,npwp,bank_account,invoice_prefix,wa_template")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const bank = parseBankAccount(company?.bank_account ?? null);
  const initial = {
    name: company?.name ?? "",
    address: company?.address ?? "",
    npwp: company?.npwp ?? "",
    bank_name: bank.bank,
    bank_number: bank.number,
    bank_holder: bank.holder,
    invoice_prefix: company?.invoice_prefix ?? "",
    wa_template: company?.wa_template ?? "",
  };

  return (
    <>
      <TopBar
        subtitle="Akun"
        title="Profil bisnis"
        displayName={displayName}
        back={{ href: "/account" }}
      />

      <main className="mx-auto w-full max-w-[640px] px-4 pt-5 pb-nav sm:px-6 lg:pb-10">
        <p className="mb-5 text-[13.5px] leading-relaxed text-ink-3">
          Data di sini muncul di atas setiap invoice yang kamu kirim — nama
          bisnis, alamat, dan rekening tujuan transfer.
        </p>

        <BusinessForm initial={initial} />
      </main>
    </>
  );
}
