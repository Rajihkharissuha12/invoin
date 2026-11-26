import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Kebijakan Privasi Invoin: bagaimana kami mengumpulkan, menggunakan, dan melindungi data Anda.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-12 sm:px-8 sm:py-16">
      <nav className="mb-8 text-[13px]">
        <Link
          href="/"
          className="text-ink-3 underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
        >
          ← Kembali ke beranda
        </Link>
      </nav>

      <article className="space-y-6 leading-relaxed text-ink">
        <header className="space-y-2">
          <h1 className="text-[28px] font-semibold tracking-[-0.01em]">
            Kebijakan Privasi
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            Terakhir diperbarui: 26 November 2026
          </p>
        </header>

        <p>
          Kebijakan Privasi ini menjelaskan bagaimana Invoin (&quot;kami&quot;)
          mengumpulkan, menggunakan, dan melindungi data Anda saat menggunakan
          layanan kami.
        </p>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            1. Data yang Kami Kumpulkan
          </h2>
          <p>Saat Anda masuk menggunakan akun Google, kami hanya menerima:</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Nama</li>
            <li>Alamat email</li>
            <li>Foto profil (jika tersedia)</li>
          </ul>
          <p>
            Kami tidak mengakses data Google Anda yang lain, seperti Gmail,
            Drive, atau Kontak.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            2. Cara Kami Menggunakan Data
          </h2>
          <ul className="list-disc space-y-1 pl-6">
            <li>Membuat dan mengelola akun Anda</li>
            <li>Mengautentikasi Anda saat masuk</li>
            <li>Menyediakan dan meningkatkan fitur layanan</li>
            <li>Menghubungi Anda terkait layanan jika diperlukan</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            3. Pembagian Data
          </h2>
          <p>
            Kami tidak menjual atau menyewakan data pribadi Anda kepada pihak
            ketiga. Data disimpan menggunakan penyedia infrastruktur (Supabase)
            yang memproses data atas nama kami, atau diungkapkan jika
            diwajibkan oleh hukum.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            4. Penyimpanan dan Keamanan
          </h2>
          <p>
            Data disimpan di server yang diamankan dengan kontrol akses dan
            enkripsi saat transit. Meski demikian, tidak ada sistem yang
            sepenuhnya bebas risiko.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            5. Hak Anda
          </h2>
          <p>
            Anda dapat meminta akses, perubahan, atau penghapusan akun dan data
            Anda kapan saja dengan menghubungi kami lewat Instagram{" "}
            <a
              href="https://instagram.com/aisolusimuda"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              @aisolusimuda
            </a>
            . Anda juga dapat mencabut akses aplikasi ini lewat pengaturan akun
            Google Anda.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            6. Perubahan Kebijakan
          </h2>
          <p>
            Kami dapat memperbarui kebijakan ini sewaktu-waktu. Perubahan akan
            ditampilkan di halaman ini beserta tanggal pembaruan.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            7. Kontak
          </h2>
          <p>
            Pertanyaan terkait privasi, hubungi kami di Instagram{" "}
            <a
              href="https://instagram.com/aisolusimuda"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              @aisolusimuda
            </a>
          </p>
        </section>
      </article>
    </main>
  );
}
