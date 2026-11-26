import Reveal from "./Reveal";

const steps = [
  {
    index: "01",
    title: "Isi invoice",
    body: "Pilih profil usaha, tambah item dan harga. Nomor invoice, tanggal, dan total dihitung otomatis.",
    aside: "~ 40 detik",
  },
  {
    index: "02",
    title: "Edit pesan",
    body: "Draft pesan muncul otomatis — nama klien, nomor invoice, jatuh tempo. Ganti kalimatnya kalau mau.",
    aside: "~ 10 detik",
  },
  {
    index: "03",
    title: "Kirim ke WhatsApp",
    body: "Pilih WhatsApp di share sheet HP. PDF dan pesan sudah terlampir, tinggal tekan kirim.",
    aside: "~ 5 detik",
  },
];

export default function HowItWorks() {
  return (
    <section
      id="cara"
      aria-labelledby="cara-title"
      className="relative border-b border-line bg-paper-2"
    >
      <div className="mx-auto w-full max-w-[1120px] px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <Reveal className="max-w-[640px]">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
            Cara Kerja
          </p>
          <h2
            id="cara-title"
            className="mt-3 text-[clamp(28px,4vw,44px)] font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          >
            Tiga langkah, selesai.
          </h2>
        </Reveal>

        <ol className="mt-12 grid grid-cols-1 gap-y-10 sm:mt-14 md:grid-cols-3 md:gap-x-8 lg:gap-x-12">
          {steps.map((s, i) => (
            <Reveal
              key={s.index}
              delay={80 * i}
              as="li"
              className="relative md:pr-4"
            >
              {/* top rule */}
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-line-strong" />
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                  {s.aside}
                </span>
              </div>

              <div className="mt-6 flex items-baseline gap-4">
                <span className="font-mono text-[13px] font-medium text-accent">
                  {s.index}
                </span>
                <h3 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
                  {s.title}
                </h3>
              </div>
              <p className="mt-3 max-w-[38ch] text-[14.5px] leading-relaxed text-ink-3">
                {s.body}
              </p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
