const rows = [
  { label: "Jasa desain kemasan — paket 3 varian", qty: 1, price: 1_800_000 },
  { label: "Revisi di luar paket (2x)", qty: 2, price: 150_000 },
  { label: "File master AI + mockup foto", qty: 1, price: 250_000 },
];

const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

export default function InvoiceMockup() {
  const subtotal = rows.reduce((s, r) => s + r.qty * r.price, 0);
  const total = subtotal;

  return (
    <div
      aria-hidden
      className="relative w-full overflow-hidden rounded-xl border border-line bg-paper"
      style={{
        boxShadow:
          "0 1px 0 rgba(11,13,16,0.04), 0 24px 48px -24px rgba(11,13,16,0.18)",
      }}
    >
      {/* Browser-ish header strip */}
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="h-2 w-2 rounded-full bg-line-strong" />
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          invoice-1047.pdf
        </div>
        <div className="w-6" />
      </div>

      <div className="px-6 pb-6 pt-6 sm:px-8 sm:pt-7">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-paper">
                <span className="text-[12px] font-bold">S</span>
              </span>
              <span className="text-[13px] font-semibold tracking-[-0.01em]">
                Studio Senja
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-muted">
              Jl. Ciliwung 12, Bandung
              <br />
              NPWP 09.876.543.2-421.000
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              Invoice
            </p>
            <p className="mt-0.5 text-[15px] font-semibold tracking-[-0.02em] text-ink">
              #INV-1047
            </p>
            <p className="mt-0.5 text-[11px] text-muted">17 Nov 2026</p>
          </div>
        </div>

        <div className="mt-6 flex items-end justify-between gap-6 border-t border-line pt-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              Ditagihkan ke
            </p>
            <p className="mt-1 text-[12.5px] font-medium text-ink">
              Toko Kopi Lentera
            </p>
            <p className="text-[11px] text-muted">Dandy Pratama · WA aktif</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              Jatuh tempo
            </p>
            <p className="mt-1 text-[12.5px] font-medium text-ink">24 Nov</p>
          </div>
        </div>

        <ul className="mt-5 divide-y divide-line">
          {rows.map((r) => (
            <li
              key={r.label}
              className="flex items-start justify-between gap-4 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-[12.5px] text-ink">{r.label}</p>
                <p className="text-[10.5px] text-muted">
                  {r.qty} × {rupiah(r.price)}
                </p>
              </div>
              <p className="shrink-0 font-mono text-[12.5px] tabular-nums text-ink">
                {rupiah(r.qty * r.price)}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-center justify-between rounded-md bg-paper-2 px-3 py-3">
          <div>
            <p className="text-[11px] font-medium text-muted">Total</p>
            <p className="mt-0.5 text-[10px] text-muted">
              Transfer BCA 456-889-7012 a.n. Studio Senja
            </p>
          </div>
          <p className="font-mono text-[18px] font-semibold tabular-nums tracking-[-0.02em] text-ink">
            {rupiah(total)}
          </p>
        </div>
      </div>
    </div>
  );
}
