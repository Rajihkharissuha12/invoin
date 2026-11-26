import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import {
  Building2,
  Tag,
  CreditCard,
  CircleHelp,
  ChevronRight,
  LogOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import TopBar from "@/components/app/TopBar";
import { initials, fmtDate } from "@/lib/format";
import { logoutAction } from "../dashboard/actions";
import ThemeSwitcher from "./ThemeSwitcher";

export const metadata: Metadata = {
  title: "Akun",
  description: "Pengaturan akun dan tema.",
};

export const instant = false;

const menuItems = [
  { href: "/account/business", label: "Profil bisnis", icon: Building2 },
  { href: "/account/rate-card", label: "Layanan dan harga", icon: Tag },
  { href: "/plans", label: "Paket dan kuota", icon: CreditCard },
  { href: "/help", label: "Bantuan", icon: CircleHelp },
] as const;

export default async function AccountPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const meta = user?.user_metadata ?? {};
  const displayName =
    (typeof meta.display_name === "string" && meta.display_name) ||
    user?.email?.split("@")[0] ||
    "Pengguna";
  const email = user?.email ?? "—";
  const joined = fmtDate(user?.created_at);

  return (
    <>
      <TopBar subtitle="Akun" title="Akun" displayName={displayName} />

      <main className="px-4 pt-5 pb-nav sm:px-6 lg:pb-10">
        <section className="flex items-center gap-4 rounded-xl border border-line bg-paper p-4 sm:p-5">
          <span
            aria-hidden
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-line bg-paper-2 text-[18px] font-semibold tracking-[-0.01em] text-ink"
          >
            {initials(displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
              {displayName}
            </p>
            <p className="truncate text-[12.5px] text-ink-3">{email}</p>
            <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
              Bergabung {joined}
            </p>
          </div>
        </section>

        <section className="mt-6" aria-label="Pengaturan">
          <p className="mb-2 px-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            Pengaturan
          </p>
          <ul className="overflow-hidden rounded-xl border border-line bg-paper">
            {menuItems.map((it, i) => {
              const Icon = it.icon;
              return (
                <li
                  key={it.href}
                  className={i > 0 ? "border-t border-line" : ""}
                >
                  <Link
                    href={it.href}
                    className="flex min-h-[56px] items-center gap-3 px-4 py-3 transition-colors active:bg-paper-2 sm:px-5"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-paper-2 text-ink">
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span className="flex-1 text-[14.5px] font-medium text-ink">
                      {it.label}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-muted"
                      strokeWidth={1.75}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-6" aria-label="Tema">
          <p className="mb-2 px-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            Tema
          </p>
          <ThemeSwitcher />
        </section>

        <form action={logoutAction} className="mt-8">
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-paper text-[14.5px] font-medium text-ink active:bg-paper-2"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
            Keluar
          </button>
        </form>

        <p className="mt-6 text-center font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
          Invoin · versi 0.1
        </p>
      </main>
    </>
  );
}
