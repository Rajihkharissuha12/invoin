import Link from "next/link";
import type { Metadata } from "next";
import AuthCard from "@/components/auth/AuthCard";
import GoogleButton from "@/components/auth/GoogleButton";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = {
  title: "Daftar",
  description:
    "Buat akun Invoin gratis untuk mulai kirim invoice ke WhatsApp.",
};

export default function RegisterPage() {
  return (
    <AuthCard
      eyebrow="Daftar"
      title="Mulai pakai Invoin."
      description="Daftar gratis — tidak perlu kartu kredit. Kami kirim email konfirmasi."
      footer={
        <p>
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
          >
            Masuk di sini
          </Link>
          .
        </p>
      }
    >
      <GoogleButton label="Daftar dengan Google" />

      <div
        className="my-1 flex items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-muted"
        aria-hidden
      >
        <span className="h-px flex-1 bg-line" />
        <span>atau pakai email</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <RegisterForm />
    </AuthCard>
  );
}
