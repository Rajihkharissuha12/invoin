"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { navItems } from "./nav";

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Wizard / fullscreen flows draw their own sticky bottom bar; the global nav
// must stay out of the way there.
function isImmersiveRoute(pathname: string) {
  return (
    pathname === "/invoices/new" ||
    pathname.startsWith("/invoices/new/") ||
    /^\/invoices\/[^/]+\/edit(\/|$)/.test(pathname) ||
    /^\/invoices\/[^/]+\/sent(\/|$)/.test(pathname)
  );
}

export default function BottomNav() {
  const pathname = usePathname();
  if (isImmersiveRoute(pathname)) return null;
  // Split 2 on left, FAB middle, 2 on right
  const [a, b, c, d] = navItems;

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="relative mx-auto grid h-[68px] max-w-[520px] grid-cols-5 items-stretch px-2">
        <NavTab item={a} active={isActive(pathname, a.href)} />
        <NavTab item={b} active={isActive(pathname, b.href)} />
        <li className="relative">
          <Link
            href="/invoices/new"
            aria-label="Buat invoice baru"
            className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink text-paper transition-transform active:scale-95"
          >
            <Plus className="h-6 w-6" strokeWidth={2.25} />
          </Link>
        </li>
        <NavTab item={c} active={isActive(pathname, c.href)} />
        <NavTab item={d} active={isActive(pathname, d.href)} />
      </ul>
    </nav>
  );
}

function NavTab({
  item,
  active,
}: {
  item: (typeof navItems)[number];
  active: boolean;
}) {
  const Icon = item.icon;
  return (
    <li className="flex">
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`group flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium transition-colors active:bg-paper-2 ${
          active ? "text-ink" : "text-muted"
        }`}
      >
        <span
          aria-hidden
          className={`relative flex h-6 items-center ${active ? "" : ""}`}
        >
          <Icon
            className="h-5 w-5"
            strokeWidth={active ? 2 : 1.75}
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.1 : 0}
          />
          {active && (
            <span
              aria-hidden
              className="absolute -top-2 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent"
            />
          )}
        </span>
        <span className={active ? "font-semibold" : ""}>{item.label}</span>
      </Link>
    </li>
  );
}
