import Link from "next/link";
import type { Metadata } from "next";
import { AlertCircle } from "lucide-react";
import AuthCard from "@/components/auth/AuthCard";
import GoogleButton from "@/components/auth/GoogleButton";
import LoginForm from "./LoginForm";
import { safeNext } from "@/lib/safe-redirect";

const errorMessages: Record<string, string> = {
  invalid_link:
    "Tautan konfirmasi tidak berlaku atau sudah dipakai. Silakan masuk atau kirim ulang email.",
  oauth_failed:
    "Masuk dengan Google tidak berhasil. Coba lagi atau pakai email.",
};

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke akun Invoin untuk membuat dan kirim invoice.",
};

// Opt out of static prerendering (reads searchParams at request time).
export const instant = false;

export default async function LoginPage({
  searchParams,
}: PageProps<"/login">) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = safeNext(raw);
  const errKey = Array.isArray(sp.error) ? sp.error[0] : sp.error;
  const banner =
    typeof errKey === "string" ? errorMessages[errKey] ?? null : null;

  return (
    <AuthCard
      eyebrow="Masuk"
      title="Selamat datang lagi."
      description="Masuk pakai email atau Google untuk lanjut ke dashboard."
      footer={
        <p>
          Belum punya akun?{" "}
          <Link
            href={`/register${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`}
            className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
          >
            Daftar gratis
          </Link>
          .
        </p>
      }
    >
      {banner && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5 text-[13px] text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{banner}</span>
        </div>
      )}

      <GoogleButton label="Masuk dengan Google" next={next} />

      <div
        className="my-1 flex items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-muted"
        aria-hidden
      >
        <span className="h-px flex-1 bg-line" />
        <span>atau</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <LoginForm next={next} />
    </AuthCard>
  );
}
