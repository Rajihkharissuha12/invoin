import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { FileText, Plus } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import TopBar from "@/components/app/TopBar";
import InvoiceRow from "@/components/app/InvoiceRow";
import EmptyState from "@/components/app/EmptyState";
import { InvoiceRowSkeleton } from "@/components/app/Skeleton";
import { listInvoices } from "@/lib/data/invoices";
import InvoiceListControls from "./InvoiceListControls";

export const metadata: Metadata = {
  title: "Invoice",
  description: "Semua invoice kamu.",
};

export const instant = false;

export default async function InvoicesPage({
  searchParams,
}: PageProps<"/invoices">) {
  await connection();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const filterRaw = typeof sp.filter === "string" ? sp.filter : "all";
  const sortRaw = typeof sp.sort === "string" ? sp.sort : "recent";
  const filter = (["all", "draft", "sent", "overdue", "paid"].includes(filterRaw)
    ? filterRaw
    : "all") as "all" | "draft" | "sent" | "overdue" | "paid";
  const sort = (["recent", "due_soon", "amount_desc"].includes(sortRaw)
    ? sortRaw
    : "recent") as "recent" | "due_soon" | "amount_desc";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const displayName =
    (user?.user_metadata?.display_name as string | undefined) || null;

  return (
    <>
      <TopBar subtitle="Invoice" title="Invoice" displayName={displayName} />

      <main className="pb-nav lg:pb-10">
        <div className="sticky top-14 z-20 border-b border-line bg-paper/95 pt-safe backdrop-blur-md">
          <div className="flex flex-col gap-2 px-4 pt-3 pb-2 sm:px-6">
            <InvoiceListControls
              q={q}
              filter={filter === "all" ? "all" : filter}
              sort={sort}
            />
          </div>
        </div>

        <div className="mt-3 px-4 sm:px-6">
          <div className="rounded-xl border border-line bg-paper">
            <Suspense fallback={<ListSkeleton />}>
              <List q={q} filter={filter} sort={sort} />
            </Suspense>
          </div>
        </div>
      </main>

      {/* FAB on mobile already lives in BottomNav */}
      <Link
        href="/invoices/new"
        className="fixed right-5 bottom-[calc(80px+env(safe-area-inset-bottom))] z-30 hidden h-12 items-center gap-2 rounded-full bg-ink px-4 text-[13.5px] font-semibold text-paper shadow-[0_6px_16px_-6px_rgba(11,13,16,0.45)] sm:inline-flex lg:bottom-6"
      >
        <Plus className="h-4 w-4" strokeWidth={2.25} />
        Buat invoice
      </Link>
    </>
  );
}

async function List({
  q,
  filter,
  sort,
}: {
  q: string;
  filter: "all" | "draft" | "sent" | "overdue" | "paid";
  sort: "recent" | "due_soon" | "amount_desc";
}) {
  // listInvoices computes "today" from `new Date()` for the overdue filter —
  // opt into runtime so Next doesn't flag it during prerender.
  await connection();
  const rows = await listInvoices({ q, filter, sort, limit: 50 });
  if (rows.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          icon={<FileText className="h-5 w-5" strokeWidth={1.75} />}
          title={q ? "Tidak ada hasil" : "Belum ada invoice"}
          description={
            q
              ? "Coba kata kunci lain atau hapus filter."
              : "Mulai dari yang pertama. Nanti akan muncul di sini."
          }
          action={q ? undefined : { label: "Buat invoice", href: "/invoices/new" }}
        />
      </div>
    );
  }
  return (
    <>
      {rows.map((r) => (
        <InvoiceRow key={r.id} invoice={r} />
      ))}
    </>
  );
}

function ListSkeleton() {
  return (
    <>
      <InvoiceRowSkeleton />
      <InvoiceRowSkeleton />
      <InvoiceRowSkeleton />
      <InvoiceRowSkeleton />
      <InvoiceRowSkeleton />
    </>
  );
}
