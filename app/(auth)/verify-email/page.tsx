import Link from "next/link";
import type { Metadata } from "next";
import { Mail } from "lucide-react";
import AuthCard from "@/components/auth/AuthCard";
import ResendForm from "./ResendForm";

export const metadata: Metadata = {
  title: "Cek email kamu",
  description: "Konfirmasi alamat email untuk mengaktifkan akun Invoin.",
};

export const instant = false;

export default async function VerifyEmailPage({
  searchParams,
}: PageProps<"/verify-email">) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.e) ? sp.e[0] : sp.e;
  const email = typeof raw === "string" ? raw.trim() : "";

  return (
    <AuthCard
      eyebrow="Konfirmasi"
      title="Cek kotak masuk kamu."
      description={
        email ? (
          <>
            Kami kirim tautan konfirmasi ke{" "}
            <span className="font-semibold text-ink">{email}</span>. Klik
            tombolnya untuk mengaktifkan akun.
          </>
        ) : (
          "Kami sudah kirim tautan konfirmasi ke email kamu. Klik tombolnya untuk mengaktifkan akun."
        )
      }
      footer={
        <p>
          Salah alamat?{" "}
          <Link
            href="/register"
            className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
          >
            Daftar ulang
          </Link>
          .
        </p>
      }
    >
      <div className="flex items-start gap-3 rounded-md border border-line bg-paper-2 px-4 py-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-paper text-ink">
          <Mail className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <ul className="flex flex-col gap-1 text-[13px] leading-relaxed text-ink-3">
          <li>1. Buka email kamu.</li>
          <li>2. Klik tombol &ldquo;Konfirmasi email&rdquo;.</li>
          <li>3. Kami akan bawa kamu langsung ke dashboard.</li>
        </ul>
      </div>

      {email && <ResendForm email={email} />}

      <p className="text-[12.5px] text-muted">
        Tidak menemukan email? Cek folder spam, atau tunggu 1 menit sebelum
        kirim ulang.
      </p>
    </AuthCard>
  );
}
