import { Building2, FileText, MessagesSquare, Smartphone } from "lucide-react";
import Reveal from "./Reveal";

const items = [
  {
    icon: Building2,
    title: "Banyak profil usaha, satu aplikasi",
    body: "Simpan beberapa toko atau brand terpisah. Setiap profil punya logo, nomor rekening, dan template invoice sendiri — tinggal pilih waktu bikin.",
  },
  {
    icon: FileText,
    title: "Template invoice siap pakai",
    body: "Pilih dari beberapa layout yang sudah rapi — minimal, klasik, atau versi dengan rincian pajak. Isi item, total terhitung otomatis dalam rupiah.",
  },
  {
    icon: MessagesSquare,
    title: "Kirim ke WhatsApp dari share sheet",
    body: "PDF dan pesan draft muncul di share bawaan HP. Edit kalimatnya dulu di WhatsApp, baru tekan kirim. Tidak perlu login API apa pun.",
  },
  {
    icon: Smartphone,
    title: "Pasang ke layar utama HP",
    body: "Tambah ke home screen seperti aplikasi biasa — tanpa App Store, tanpa Play Store. Buka sekali tap, jalan offline untuk draft.",
  },
];

export default function Features() {
  return (
    <section
      id="fitur"
      aria-labelledby="fitur-title"
      className="border-b border-line"
    >
      <div className="mx-auto w-full max-w-[1120px] px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <Reveal className="max-w-[640px]">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
            Fitur
          </p>
          <h2
            id="fitur-title"
            className="mt-3 text-[clamp(28px,4vw,44px)] font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          >
            Semua yang perlu, tidak lebih.
          </h2>
          <p className="mt-4 max-w-[52ch] text-[15.5px] leading-relaxed text-ink-3">
            Fitur dipilih berdasarkan kebiasaan tagih harian — bukan daftar
            panjang di landing page kompetitor.
          </p>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-10 sm:mt-14 sm:grid-cols-2 lg:gap-x-16 lg:gap-y-14">
          {items.map(({ icon: Icon, title, body }, i) => (
            <Reveal key={title} delay={60 * i} as="article" className="group">
              <div className="flex h-10 w-10 items-center justify-center rounded-md border border-line bg-paper text-ink transition-colors group-hover:border-ink">
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <h3 className="mt-5 text-[19px] font-semibold tracking-[-0.015em] text-ink">
                {title}
              </h3>
              <p className="mt-2 max-w-[42ch] text-[14.5px] leading-relaxed text-ink-3">
                {body}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
