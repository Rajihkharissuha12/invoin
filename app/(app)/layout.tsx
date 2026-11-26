import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import BottomNav from "@/components/app/BottomNav";
import SideRail from "@/components/app/SideRail";

export const instant = false;

// Authenticated app surfaces hold per-user data; crawlers should never index
// them. Google's AI uses the same robots signal as regular Googlebot.
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default async function AppLayout({ children }: { children: ReactNode }) {
  // `supabase.auth.getUser()` validates the JWT, which touches `Date.now()`
  // for expiry checks. Under cacheComponents, that triggers a prerender error
  // unless the route is explicitly request-bound. connection() does that.
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <SideRail />
      <div className="lg:pl-[220px]">
        <div className="mx-auto w-full max-w-[960px]">{children}</div>
      </div>
      <BottomNav />
    </div>
  );
}
