import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Users, UserPlus } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import TopBar from "@/components/app/TopBar";
import EmptyState from "@/components/app/EmptyState";
import { Skeleton } from "@/components/app/Skeleton";
import { listClients } from "@/lib/data/clients";
import ClientsList from "./ClientsList";
import ClientsSearch from "./ClientsSearch";

export const metadata: Metadata = {
  title: "Klien",
  description: "Daftar klien kamu.",
};

export const instant = false;

export default async function ClientsPage({
  searchParams,
}: PageProps<"/clients">) {
  await connection();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const displayName =
    (user?.user_metadata?.display_name as string | undefined) || null;

  return (
    <>
      <TopBar subtitle="Klien" title="Klien" displayName={displayName} />

      <main className="pb-nav lg:pb-10">
        <div className="sticky top-14 z-20 border-b border-line bg-paper/95 pt-safe backdrop-blur-md">
          <div className="flex items-center gap-2 px-4 pt-3 pb-3 sm:px-6">
            <div className="flex-1">
              <ClientsSearch initial={q} />
            </div>
            <Link
              href="/clients/new"
              aria-label="Tambah klien"
              className="flex h-11 min-w-[44px] shrink-0 items-center gap-1.5 rounded-md border border-line-strong bg-paper px-3 text-[13px] font-medium text-ink active:bg-paper-2"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Tambah</span>
            </Link>
          </div>
        </div>

        <div className="mt-3 px-4 sm:px-6">
          <div className="rounded-xl border border-line bg-paper">
            <Suspense fallback={<ListSkeleton />}>
              <ClientsSection q={q} />
            </Suspense>
          </div>
        </div>
      </main>
    </>
  );
}

async function ClientsSection({ q }: { q: string }) {
  const rows = await listClients(q);
  if (rows.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          icon={<Users className="h-5 w-5" strokeWidth={1.75} />}
          title={q ? "Tidak ada klien yang cocok" : "Belum ada klien"}
          description={
            q
              ? "Coba kata kunci lain."
              : "Tambah klien pertama supaya bisa langsung dipilih saat buat invoice."
          }
          action={q ? undefined : { label: "Tambah klien", href: "/clients/new" }}
        />
      </div>
    );
  }
  return <ClientsList rows={rows} />;
}

function ListSkeleton() {
  return (
    <div className="divide-y divide-line">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <Skeleton className="h-10 w-10" rounded="rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
