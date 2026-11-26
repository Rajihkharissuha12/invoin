"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import SearchInput from "@/components/app/SearchInput";

export default function ClientsSearch({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onSearch(val: string) {
    setQ(val);
    const params = new URLSearchParams(searchParams.toString());
    if (val) params.set("q", val);
    else params.delete("q");
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  return (
    <SearchInput
      label="Cari klien"
      value={q}
      onValueChange={onSearch}
      placeholder="Cari nama atau nomor WhatsApp…"
    />
  );
}
