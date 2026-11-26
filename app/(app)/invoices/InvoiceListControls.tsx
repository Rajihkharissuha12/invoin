"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, Check } from "lucide-react";
import SearchInput from "@/components/app/SearchInput";
import FilterChips from "@/components/app/FilterChips";
import BottomSheet from "@/components/app/BottomSheet";

const filterOptions = [
  { value: "all", label: "Semua" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Terkirim" },
  { value: "overdue", label: "Jatuh tempo" },
  { value: "paid", label: "Lunas" },
] as const;

const sortOptions = [
  { value: "recent", label: "Terbaru dibuat" },
  { value: "due_soon", label: "Jatuh tempo terdekat" },
  { value: "amount_desc", label: "Nilai terbesar" },
] as const;

type Filter = (typeof filterOptions)[number]["value"];
type Sort = (typeof sortOptions)[number]["value"];

export default function InvoiceListControls({
  q: initialQ,
  filter: initialFilter,
  sort: initialSort,
}: {
  q: string;
  filter: Filter;
  sort: Sort;
}) {
  const [q, setQ] = useState(initialQ);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [sort, setSort] = useState<Sort>(initialSort);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function pushState(next: { q?: string; filter?: Filter; sort?: Sort }) {
    const params = new URLSearchParams(searchParams.toString());
    const entries = {
      q: next.q ?? q,
      filter: next.filter ?? filter,
      sort: next.sort ?? sort,
    };
    Object.entries(entries).forEach(([k, v]) => {
      if (!v || (k === "filter" && v === "all") || (k === "sort" && v === "recent")) {
        params.delete(k);
      } else {
        params.set(k, v);
      }
    });
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  function onSearch(val: string) {
    setQ(val);
    pushState({ q: val });
  }
  function onFilter(val: Filter) {
    setFilter(val);
    pushState({ filter: val });
  }
  function onSort(val: Sort) {
    setSort(val);
    pushState({ sort: val });
    setSheetOpen(false);
  }

  const sortLabel = sortOptions.find((s) => s.value === sort)?.label ?? "Urutkan";

  return (
    <>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <SearchInput
            label="Cari invoice"
            value={q}
            onValueChange={onSearch}
            placeholder="Cari nomor atau nama klien…"
          />
        </div>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="flex h-11 min-w-[44px] shrink-0 items-center gap-1.5 rounded-md border border-line-strong bg-paper px-3 text-[13px] font-medium text-ink active:bg-paper-2"
          aria-haspopup="dialog"
          aria-label={`Urutkan: ${sortLabel}`}
        >
          <ArrowUpDown className="h-4 w-4" strokeWidth={1.75} />
          <span className="hidden sm:inline">{sortLabel}</span>
        </button>
      </div>

      <FilterChips<Filter>
        options={filterOptions}
        value={filter}
        onChange={onFilter}
        ariaLabel="Filter status"
      />

      <BottomSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Urutkan"
        description="Pilih cara menyusun daftar invoice."
      >
        <ul className="flex flex-col gap-1 pb-2">
          {sortOptions.map((opt) => {
            const active = opt.value === sort;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  onClick={() => onSort(opt.value)}
                  className={`flex min-h-[52px] w-full items-center justify-between rounded-md border px-4 text-[14.5px] transition-colors active:bg-paper-2 ${
                    active
                      ? "border-ink bg-paper-2 text-ink"
                      : "border-line bg-paper text-ink-2"
                  }`}
                >
                  <span className={active ? "font-semibold" : ""}>
                    {opt.label}
                  </span>
                  {active && <Check className="h-4 w-4 text-accent" strokeWidth={2} />}
                </button>
              </li>
            );
          })}
        </ul>
      </BottomSheet>
    </>
  );
}
