import type { Metadata } from "next";
import type { ReactNode } from "react";
import AuthSplit from "@/components/auth/AuthSplit";

// Login/register/verify pages are thin and duplicate across sessions; they
// don't earn their own rankings and shouldn't dilute the landing page.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthSplit>{children}</AuthSplit>;
}
