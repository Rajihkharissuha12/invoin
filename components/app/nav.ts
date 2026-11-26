import { Home, FileText, Users, UserCircle2 } from "lucide-react";

export const navItems = [
  { href: "/dashboard", label: "Beranda", icon: Home },
  { href: "/invoices", label: "Invoice", icon: FileText },
  { href: "/clients", label: "Klien", icon: Users },
  { href: "/account", label: "Akun", icon: UserCircle2 },
] as const;

export type NavItem = (typeof navItems)[number];
