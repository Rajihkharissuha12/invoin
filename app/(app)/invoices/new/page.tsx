import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import NewInvoiceClient, { EmptyCompanyState } from "./NewInvoiceClient";

export const metadata: Metadata = { title: "Buat invoice" };
export const instant = false;

export default async function NewInvoicePage() {
  await connection();
  const supabase = await createClient();

  const [companiesRes, clientsRes] = await Promise.all([
    supabase.from("companies").select("id,name").order("created_at", { ascending: false }),
    supabase
      .from("clients")
      .select("id,name,whatsapp")
      .order("name", { ascending: true }),
  ]);

  const companies = companiesRes.data ?? [];
  const clients = clientsRes.data ?? [];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 w-full max-w-[960px] items-center gap-3 px-4 sm:px-6">
          <Link
            href="/invoices"
            aria-label="Kembali"
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-md text-ink active:bg-paper-2"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
              Invoice baru
            </p>
            <h1 className="truncate text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
              Mulai dari pilih klien
            </h1>
          </div>
        </div>
      </header>

      {companies.length === 0 ? (
        <EmptyCompanyState />
      ) : (
        <NewInvoiceClient companies={companies} initialClients={clients} />
      )}
    </>
  );
}
