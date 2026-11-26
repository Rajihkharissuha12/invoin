"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { navItems } from "./nav";

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Keep in sync with BottomNav.isImmersiveRoute.
function isImmersiveRoute(pathname: string) {
  return (
    pathname === "/invoices/new" ||
    pathname.startsWith("/invoices/new/") ||
    /^\/invoices\/[^/]+\/edit(\/|$)/.test(pathname) ||
    /^\/invoices\/[^/]+\/sent(\/|$)/.test(pathname)
  );
}

export default function SideRail() {
  const pathname = usePathname();
  if (isImmersiveRoute(pathname)) return null;
  return (
    <aside
      aria-label="Navigasi utama"
      className="fixed inset-y-0 left-0 z-40 hidden w-[220px] flex-col gap-1 border-r border-line bg-paper px-4 py-5 lg:flex"
    >
      <Link href="/dashboard" className="mb-6 inline-flex items-center gap-2">
        <Image
          src="/icon.svg"
          alt=""
          aria-hidden
          width={28}
          height={28}
          className="h-7 w-7 rounded-md"
        />
        <span className="text-[16px] font-bold tracking-[-0.02em] text-ink">
          Invoin
        </span>
      </Link>

      <Link
        href="/invoices/new"
        className="mb-4 inline-flex h-10 items-center gap-2 rounded-md bg-ink px-3 text-[13.5px] font-semibold text-paper transition-colors hover:bg-ink-2"
      >
        <Plus className="h-4 w-4" strokeWidth={2.25} />
        Buat invoice
      </Link>

      <ul className="flex flex-col gap-0.5">
        {navItems.map((it) => {
          const active = isActive(pathname, it.href);
          const Icon = it.icon;
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 items-center gap-3 rounded-md px-3 text-[13.5px] font-medium transition-colors ${
                  active
                    ? "bg-paper-2 text-ink"
                    : "text-ink-3 hover:bg-paper-2 hover:text-ink"
                }`}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  strokeWidth={active ? 2 : 1.75}
                />
                {it.label}
                {active && (
                  <span
                    aria-hidden
                    className="ml-auto h-1.5 w-1.5 rounded-full bg-accent"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
