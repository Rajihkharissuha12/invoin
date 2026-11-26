import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Syarat dan Ketentuan",
  description:
    "Syarat dan Ketentuan penggunaan layanan Invoin untuk membuat dan mengirim invoice.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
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
            Syarat dan Ketentuan
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            Terakhir diperbarui: 26 November 2026
          </p>
        </header>

        <p>
          Dengan mengakses atau menggunakan Invoin (&quot;Layanan&quot;), Anda
          menyetujui syarat dan ketentuan berikut. Jika tidak setuju, mohon
          tidak menggunakan Layanan.
        </p>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            1. Akun
          </h2>
          <p>
            Anda masuk menggunakan akun Google. Anda bertanggung jawab menjaga
            keamanan akun dan seluruh aktivitas yang terjadi di dalamnya.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            2. Penggunaan yang Diizinkan
          </h2>
          <p>Anda setuju untuk tidak:</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Menggunakan Layanan untuk tujuan melanggar hukum</li>
            <li>Mengganggu atau merusak sistem dan keamanan Layanan</li>
            <li>Mengakses data pengguna lain tanpa izin</li>
            <li>Menyalahgunakan Layanan secara otomatis (spam, bot berlebihan)</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            3. Konten Anda
          </h2>
          <p>
            Anda tetap memiliki hak atas data dan konten yang Anda masukkan.
            Anda memberi kami izin terbatas untuk menyimpan dan memprosesnya
            demi menjalankan Layanan.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            4. Ketersediaan Layanan
          </h2>
          <p>
            Layanan disediakan &quot;sebagaimana adanya&quot;. Kami tidak
            menjamin Layanan bebas gangguan atau error, dan dapat mengubah atau
            menghentikan fitur sewaktu-waktu.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            5. Batasan Tanggung Jawab
          </h2>
          <p>
            Sejauh diizinkan hukum, kami tidak bertanggung jawab atas kerugian
            tidak langsung yang timbul dari penggunaan Layanan.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            6. Penghentian Akun
          </h2>
          <p>
            Kami dapat menangguhkan atau menghapus akun yang melanggar
            ketentuan ini. Anda dapat berhenti menggunakan Layanan kapan saja.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            7. Perubahan Ketentuan
          </h2>
          <p>
            Kami dapat memperbarui ketentuan ini. Penggunaan Layanan setelah
            perubahan berarti Anda menyetujui versi terbaru.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">
            8. Kontak
          </h2>
          <p>
            Pertanyaan, hubungi kami di Instagram{" "}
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
