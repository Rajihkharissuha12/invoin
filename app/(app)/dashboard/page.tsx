import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { ArrowRight, Plus, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import TopBar from "@/components/app/TopBar";
import QuotaCard from "@/components/app/QuotaCard";
import StatGrid from "@/components/app/StatGrid";
import InvoiceRow from "@/components/app/InvoiceRow";
import EmptyState from "@/components/app/EmptyState";
import InstallPrompt from "@/components/app/InstallPrompt";
import { Skeleton, InvoiceRowSkeleton, StatCardSkeleton } from "@/components/app/Skeleton";
import { getQuota } from "@/lib/data/quota";
import { getDashboardAggregates, getRecentInvoices } from "@/lib/data/invoices";

export const metadata: Metadata = {
  title: "Beranda",
  description: "Ringkasan kuota, tagihan, dan invoice terbaru.",
};

export const instant = false;

export default async function DashboardPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const displayName =
    (user?.user_metadata?.display_name as string | undefined) ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "teman";

  return (
    <>
      <TopBar
        subtitle="Beranda"
        title={`Halo, ${displayName}`}
        displayName={displayName}
      />

      <main className="px-4 pt-5 pb-nav sm:px-6 lg:pb-10">
        <div className="flex flex-col gap-5 sm:gap-6">
          <Suspense fallback={<QuotaSkeleton />}>
            <QuotaSection />
          </Suspense>

          <section aria-label="Ringkasan bulan ini">
            <Suspense fallback={<StatsSkeleton />}>
              <StatsSection />
            </Suspense>
          </section>

          <Link
            href="/invoices/new"
            className="hidden h-12 items-center justify-center gap-2 rounded-md bg-ink px-4 text-[14.5px] font-semibold text-paper active:scale-[0.99] lg:inline-flex"
          >
            <Plus className="h-4 w-4" strokeWidth={2.25} />
            Buat invoice
          </Link>

          <section aria-label="Invoice terbaru" className="flex flex-col">
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ink">
                Invoice terbaru
              </h2>
              <Link
                href="/invoices"
                className="inline-flex h-11 items-center gap-1 rounded-md px-3 text-[13px] font-medium text-ink-3 active:text-ink"
              >
                Lihat semua
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </Link>
            </div>

            <div className="rounded-xl border border-line bg-paper">
              <Suspense fallback={<InvoicesSkeleton />}>
                <RecentInvoicesSection />
              </Suspense>
            </div>
          </section>

          <InstallPrompt />
        </div>
      </main>
    </>
  );
}

async function QuotaSection() {
  // QuotaCard uses `new Date()` for the reset-days calculation.
  await connection();
  const quota = await getQuota();
  return <QuotaCard quota={quota} />;
}

async function StatsSection() {
  // getDashboardAggregates computes month boundaries from `new Date()`.
  await connection();
  const data = await getDashboardAggregates();
  return <StatGrid data={data} />;
}

async function RecentInvoicesSection() {
  await connection();
  const rows = await getRecentInvoices(5);
  if (rows.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          icon={<FileText className="h-5 w-5" strokeWidth={1.75} />}
          title="Belum ada invoice"
          description="Mulai dengan buat invoice pertamamu, lalu kirim ke klien lewat WhatsApp."
          action={{ label: "Buat invoice", href: "/invoices/new" }}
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

function QuotaSkeleton() {
  return (
    <div className="rounded-xl border border-line bg-paper p-4">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-6 w-40" />
      <Skeleton className="mt-4 h-1.5 w-full" rounded="rounded-full" />
      <Skeleton className="mt-3 h-3 w-32" />
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <StatCardSkeleton />
      <StatCardSkeleton />
      <StatCardSkeleton />
      <StatCardSkeleton />
    </div>
  );
}

function InvoicesSkeleton() {
  return (
    <>
      <InvoiceRowSkeleton />
      <InvoiceRowSkeleton />
      <InvoiceRowSkeleton />
    </>
  );
}
