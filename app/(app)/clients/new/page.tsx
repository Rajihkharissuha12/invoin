import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import TopBar from "@/components/app/TopBar";
import NewClientForm from "./NewClientForm";

export const metadata: Metadata = {
  title: "Tambah klien",
  description: "Tambah klien baru untuk dipilih saat buat invoice.",
};

export const instant = false;

export default async function NewClientPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const displayName =
    (user?.user_metadata?.display_name as string | undefined) || null;

  return (
    <>
      <TopBar
        subtitle="Klien"
        title="Tambah klien"
        displayName={displayName}
        back={{ href: "/clients" }}
      />

      <main className="mx-auto w-full max-w-[640px] px-4 pt-5 pb-nav sm:px-6 lg:pb-10">
        <p className="mb-5 text-[13.5px] leading-relaxed text-ink-3">
          Isi nama dan nomor WhatsApp. Klien yang tersimpan bisa langsung dipilih
          saat buat invoice baru.
        </p>

        <NewClientForm />
      </main>
    </>
  );
}
