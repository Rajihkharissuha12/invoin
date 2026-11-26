export type Faq = { q: string; a: string };

// Shared between the landing page FAQ UI and the FAQPage JSON-LD on `/`.
// Keep answers factual and dalam bahasa yang ramah untuk pengguna non-teknis.
export const faqs: Faq[] = [
  {
    q: "Invoin gratis atau berbayar?",
    a: "Invoin gratis untuk pemakaian pribadi dengan kuota invoice per bulan. Semua fitur inti — buat invoice, kirim PDF ke WhatsApp, tandai lunas — tersedia di paket gratis. Paket berbayar untuk kuota lebih besar dan fitur tim akan menyusul.",
  },
  {
    q: "Apakah data saya aman?",
    a: "Aman. Setiap akun hanya bisa mengakses data miliknya sendiri. Data invoice, klien, dan profil bisnis dikirim lewat koneksi terenkripsi dan disimpan di penyimpanan kami yang terlindungi. File seperti logo dan tanda tangan juga hanya bisa dibuka oleh pemilik akun.",
  },
  {
    q: "Bisa dipakai di iPhone dan Android?",
    a: "Bisa. Invoin dibuka langsung dari browser HP kamu — tidak perlu install dari App Store atau Play Store. Setelah invoice jadi, PDF-nya tinggal dibagikan ke WhatsApp klien lewat tombol bagikan bawaan HP.",
  },
  {
    q: "Bagaimana cara pasang Invoin ke layar utama HP?",
    a: "Di Android: buka Invoin di Chrome, ketuk menu tiga titik, lalu pilih “Pasang aplikasi”. Di iPhone: buka Invoin di Safari, ketuk ikon bagikan, lalu pilih “Ke Layar Utama”. Setelah dipasang, Invoin akan terbuka layar penuh seperti aplikasi biasa.",
  },
  {
    q: "Apakah Invoin mengirim pesan WhatsApp otomatis ke klien?",
    a: "Tidak. Invoin menyiapkan file PDF invoice beserta nomor dan pesan untuk klien, lalu membuka WhatsApp di HP kamu. Kamu yang memilih chat tujuan dan menekan tombol kirim — persis seperti mengirim file lewat WhatsApp seperti biasa. Invoin tidak pernah menyimpan atau meneruskan pesan WhatsApp kamu.",
  },
  {
    q: "Apakah invoice saya tetap aman kalau ganti HP?",
    a: "Aman. Karena semua data tersimpan di akun Invoin kamu, cukup masuk dengan email yang sama di HP baru — semua invoice, klien, dan profil bisnis langsung muncul. Tidak perlu ekspor atau impor manual.",
  },
];
