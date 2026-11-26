"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, UserPlus, Users, Search, Building2 } from "lucide-react";
import SearchInput from "@/components/app/SearchInput";
import { createDraftWithClient } from "./actions";
import { createClient as supabaseClient } from "@/lib/supabase/client";
import AddClientSheet from "./AddClientSheet";
import { initials } from "@/lib/format";

type Client = { id: string; name: string; whatsapp: string | null };
type Company = { id: string; name: string };

export default function NewInvoiceClient({
  companies,
  initialClients,
}: {
  companies: Company[];
  initialClients: Client[];
}) {
  const [q, setQ] = useState("");
  const [clients, setClients] = useState(initialClients);
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visible = q.trim()
    ? clients.filter(
        (c) =>
          c.name.toLowerCase().includes(q.trim().toLowerCase()) ||
          (c.whatsapp ?? "").includes(q.trim()),
      )
    : clients;

  function pick(clientId: string) {
    setError(null);
    setSelectingId(clientId);
    startTransition(async () => {
      try {
        await createDraftWithClient(clientId, companyId || undefined);
      } catch (e) {
        setSelectingId(null);
        setError(
          e instanceof Error ? e.message : "Gagal membuat draft. Coba lagi.",
        );
      }
    });
  }

  async function handleNewClient(name: string, whatsapp: string) {
    const supabase = supabaseClient();
    const { data: userRes } = await supabase.auth.getUser();
    const userId = userRes.user?.id;
    if (!userId) throw new Error("Sesi berakhir. Silakan masuk lagi.");
    const { data, error: insertErr } = await supabase
      .from("clients")
      .insert({ user_id: userId, name, whatsapp })
      .select("id,name,whatsapp")
      .single();
    if (insertErr || !data) {
      throw new Error(insertErr?.message ?? "Gagal menyimpan klien.");
    }
    setClients((prev) => [data, ...prev]);
    setSheetOpen(false);
    pick(data.id);
  }

  return (
    <main className="px-4 pt-5 pb-nav sm:px-6 lg:pb-10">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
        Langkah 1 dari 4 · Siapa
      </p>
      <h1 className="mt-2 text-[22px] font-bold tracking-[-0.02em] text-ink">
        Untuk klien yang mana?
      </h1>
      <p className="mt-1 text-[13.5px] text-ink-3">
        Pilih atau tambah klien dulu. Draft tersimpan otomatis setelah kamu
        pilih.
      </p>

      {companies.length > 1 && (
        <section className="mt-5">
          <label className="mb-2 flex items-center gap-2 text-[12px] font-mono uppercase tracking-[0.14em] text-muted">
            <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            Profil bisnis
          </label>
          <div className="flex flex-wrap gap-2">
            {companies.map((c) => {
              const active = c.id === companyId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCompanyId(c.id)}
                  className={`inline-flex h-11 items-center rounded-full border px-4 text-[13px] font-medium transition-colors ${
                    active
                      ? "border-ink bg-ink text-paper"
                      : "border-line-strong bg-paper text-ink-2"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-6">
        <SearchInput
          label="Cari klien"
          value={q}
          onValueChange={setQ}
          placeholder="Cari nama atau nomor…"
        />
      </section>

      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="mt-3 flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-dashed border-line-strong bg-paper px-4 py-3 text-left transition-colors active:bg-paper-2"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper-2">
          <UserPlus className="h-4 w-4 text-ink" strokeWidth={1.75} />
        </span>
        <span className="flex-1">
          <p className="text-[14.5px] font-medium text-ink">Tambah klien baru</p>
          <p className="text-[12px] text-ink-3">Nama + nomor WhatsApp</p>
        </span>
        <ArrowRight className="h-4 w-4 text-muted" strokeWidth={1.75} />
      </button>

      <section className="mt-5 rounded-xl border border-line bg-paper">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <Users className="h-6 w-6 text-muted" strokeWidth={1.75} />
            <p className="text-[13.5px] text-ink-3">
              {q ? "Tidak ada klien cocok." : "Belum ada klien."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {visible.map((c) => {
              const isSelecting = selectingId === c.id;
              const otherSelecting = pending && !isSelecting;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={otherSelecting || isSelecting}
                    onClick={() => pick(c.id)}
                    className={`flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-paper-2 ${
                      otherSelecting ? "opacity-40" : ""
                    } ${isSelecting ? "bg-paper-2" : ""}`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper-2 text-[12.5px] font-semibold text-ink">
                      {initials(c.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-medium text-ink">
                        {c.name}
                      </p>
                      {c.whatsapp && (
                        <p className="truncate text-[12px] font-mono tabular-nums text-ink-3">
                          {c.whatsapp}
                        </p>
                      )}
                    </span>
                    {isSelecting ? (
                      <Loader2 className="h-4 w-4 animate-spin text-accent" />
                    ) : (
                      <ArrowRight className="h-4 w-4 text-muted" strokeWidth={1.75} />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {error && (
        <p role="alert" className="mt-3 text-[13px] text-danger">
          {error}
        </p>
      )}

      <AddClientSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onCreate={handleNewClient}
      />
    </main>
  );
}

export function EmptyCompanyState() {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center pb-nav">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-line bg-paper">
        <Building2 className="h-6 w-6 text-muted" strokeWidth={1.5} />
      </div>
      <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink">
        Buat profil bisnis dulu
      </h2>
      <p className="mt-2 max-w-[36ch] text-[13.5px] text-ink-3">
        Satu kali setup: nama brand, rekening bank, dan logo. Setelah itu kamu
        bisa buat invoice sebanyak-banyaknya.
      </p>
      <Link
        href="/account/business"
        className="mt-5 inline-flex h-11 items-center justify-center rounded-md bg-ink px-5 text-[14px] font-semibold text-paper"
      >
        Buat profil bisnis
      </Link>
    </main>
  );
}

export { Search };
