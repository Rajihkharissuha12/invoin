"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  AlertCircle,
  ExternalLink,
  RefreshCcw,
} from "lucide-react";
import { buildRenderContext, renderInvoiceHtml } from "@/lib/templates/render";
import { DEFAULT_WA_TEMPLATE, fillWaTemplate, invoicePdfFilename, waMeUrl } from "@/lib/wa";
import { generateInvoicePdf, downloadPdf, type PdfResult, type PdfPhase } from "@/lib/pdf";
import { calcTotals } from "@/lib/calc";
import { rupiah, fmtDate } from "@/lib/format";
import {
  checkQuotaAction,
  recordExportAction,
  type QuotaCheck,
} from "./actions";
import A4Preview from "@/components/app/A4Preview";

type Invoice = {
  id: string;
  number: string | null;
  issue_date: string;
  due_date: string | null;
  notes: string | null;
  payment_terms: string | null;
  tax_enabled: boolean;
  tax_rate: number;
  discount_type: "percent" | "amount" | null;
  discount_value: number;
  dp_percent: number;
  layout_config: Record<string, unknown>;
  items: Array<{
    name: string;
    platform: string | null;
    quantity: number;
    unit_price: number;
    discount_value: number;
  }>;
};
type Company = {
  name: string;
  address: string | null;
  npwp: string | null;
  bank_account: string | null;
  invoice_prefix: string | null;
  social_handles: Record<string, string>;
  logo_path: string | null;
  qris_path: string | null;
  signature_path: string | null;
  wa_template?: string | null;
};
type Client = {
  name: string;
  whatsapp: string | null;
  notes: string | null;
};
type Template = { html: string; css: string; default_config: Record<string, unknown> };

export default function StepPreview({
  invoice,
  company,
  client,
  template,
}: {
  invoice: Invoice;
  company: Company | null;
  client: Client | null;
  template: Template | undefined;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [quota, setQuota] = useState<QuotaCheck | null>(null);
  const [pdfState, setPdfState] = useState<
    | { kind: "idle" }
    | { kind: "building"; phase: PdfPhase }
    | { kind: "ready"; pdf: PdfResult }
    | { kind: "error"; msg: string }
  >({ kind: "idle" });
  const [message, setMessage] = useState<string>(() => {
    const tpl = company?.wa_template?.trim() || DEFAULT_WA_TEMPLATE;
    const totals = calcTotals({
      items: invoice.items.map((it) => ({
        quantity: it.quantity,
        unit_price: it.unit_price,
        discount_value: it.discount_value,
      })),
      tax_enabled: invoice.tax_enabled,
      tax_rate: invoice.tax_rate,
      discount_type: invoice.discount_type,
      discount_value: invoice.discount_value,
      dp_percent: invoice.dp_percent,
    });
    return fillWaTemplate(tpl, {
      nama_client: client?.name ?? "",
      no_invoice: invoice.number ?? "(akan di-generate)",
      total: rupiah(totals.total),
      jatuh_tempo: invoice.due_date ? fmtDate(invoice.due_date) : "-",
    });
  });
  const [copyFlash, setCopyFlash] = useState(false);
  const [sendState, setSendState] = useState<
    | { kind: "idle" }
    | { kind: "sharing" }
    | { kind: "recording" }
    | { kind: "record_failed"; msg: string }
    | { kind: "cancelled" }
    | { kind: "unsupported" }
  >({ kind: "idle" });

  // Build the preview HTML (also used as source for the PDF).
  const html = useMemo(() => {
    if (!template || !company || !client) return "";
    const ctx = buildRenderContext({
      invoice: {
        number: invoice.number,
        issue_date: invoice.issue_date,
        due_date: invoice.due_date,
        notes: invoice.notes,
        payment_terms: invoice.payment_terms,
        tax_enabled: invoice.tax_enabled,
        tax_rate: invoice.tax_rate,
        discount_type: invoice.discount_type,
        discount_value: invoice.discount_value,
        dp_percent: invoice.dp_percent,
        layout_config: invoice.layout_config,
        items: invoice.items.map((it) => ({
          name: it.name || "(item tanpa nama)",
          platform: it.platform,
          quantity: it.quantity,
          unit_price: it.unit_price,
          discount_value: it.discount_value,
        })),
      },
      company,
      client,
      templateDefaultConfig: template.default_config,
      signedImageOrigins: [],
    });
    return renderInvoiceHtml(
      { html: template.html, css: template.css, default_config: template.default_config },
      ctx,
    );
  }, [template, invoice, company, client]);

  const filename = invoicePdfFilename(invoice.number, client?.name ?? "klien");

  // Check quota + start PDF build on mount AND when html changes.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const q = await checkQuotaAction(invoice.id);
      if (!cancelled) setQuota(q);
    })();
    return () => {
      cancelled = true;
    };
  }, [invoice.id]);

  const buildPdf = useCallback(async () => {
    if (!html) return;
    setPdfState({ kind: "building", phase: "loading-libs" });
    try {
      const pdf = await generateInvoicePdf(html, filename, (phase) => {
        setPdfState({ kind: "building", phase });
      });
      setPdfState({ kind: "ready", pdf });
    } catch (e) {
      setPdfState({
        kind: "error",
        msg: e instanceof Error ? e.message : "Gagal membuat PDF.",
      });
    }
  }, [html, filename]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void buildPdf();
    // Rebuild when the HTML changes (data edits).
  }, [buildPdf]);

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopyFlash(true);
      setTimeout(() => setCopyFlash(false), 1500);
    } catch {
      // ignore
    }
  }

  function handleShare() {
    if (pdfState.kind !== "ready") return;
    if (quota && !quota.allowed) return;
    const file = pdfState.pdf.file;

    // iOS Safari rejects navigator.share() if ANY await happens between the
    // tap and the share call. Everything synchronous first; share is the very
    // next thing we do.
    const nav = navigator as Navigator & {
      canShare?: (d: ShareData) => boolean;
    };
    const canUseShare =
      typeof nav.share === "function" &&
      typeof nav.canShare === "function" &&
      nav.canShare({ files: [file] });

    if (!canUseShare) {
      setSendState({ kind: "unsupported" });
      return;
    }

    // Fire the share synchronously inside the gesture, then handle its
    // promise after.
    const sharePromise = navigator.share({ files: [file], text: message });
    setSendState({ kind: "sharing" });

    // Clipboard as a non-blocking side-effect — if iOS drops the text, user
    // can paste it in WhatsApp. If it throws, we don't care.
    navigator.clipboard?.writeText?.(message).catch(() => {});

    sharePromise
      .then(async () => {
        setSendState({ kind: "recording" });
        const res = await recordExportAction(invoice.id, "share");
        if (!res.ok) {
          setSendState({ kind: "record_failed", msg: res.error });
          return;
        }
        router.replace(`/invoices/${invoice.id}/sent`);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") {
          setSendState({ kind: "cancelled" });
          return;
        }
        setSendState({ kind: "unsupported" });
      });
  }

  async function retryRecord() {
    setSendState({ kind: "recording" });
    const res = await recordExportAction(invoice.id, "share");
    if (!res.ok) {
      setSendState({ kind: "record_failed", msg: res.error });
      return;
    }
    startTransition(() => {
      router.replace(`/invoices/${invoice.id}/sent`);
    });
  }

  async function handleDownload() {
    if (pdfState.kind !== "ready") return;
    downloadPdf(pdfState.pdf.file);
    // Record as 'download' so quota + freeze fire.
    void recordExportAction(invoice.id, "download");
  }

  const pdfReady = pdfState.kind === "ready";
  const pdfBuilding = pdfState.kind === "building";
  const pdfError = pdfState.kind === "error";

  const whatsappFallbackUrl = client?.whatsapp ? waMeUrl(client.whatsapp, message) : null;

  // ---- UI ----
  if (!template || !company || !client) {
    return (
      <div className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-[14px] text-ink-2">
        Data belum lengkap. Pastikan template, profil bisnis, dan klien sudah diisi
        di langkah sebelumnya.
      </div>
    );
  }

  if (quota && !quota.allowed) {
    return (
      <QuotaBlockedCard
        used={quota.used}
        limit={quota.limit}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Preview — render at native A4 width (794px) and scale down to fit */}
      <A4Preview html={html} />

      {/* Message box */}
      <section className="rounded-xl border border-line bg-paper p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            Pesan WhatsApp
          </p>
          <button
            type="button"
            onClick={copyMessage}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line-strong bg-paper px-3 text-[12.5px] font-medium text-ink active:bg-paper-2"
          >
            {copyFlash ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" strokeWidth={2} />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                Salin
              </>
            )}
          </button>
        </div>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          className="mt-2 w-full rounded-md border border-line-strong bg-paper px-3 py-2 text-[14.5px] leading-relaxed text-ink focus:border-ink focus:outline-none"
        />
        <p className="mt-1.5 text-[11.5px] text-muted">
          Perubahan di sini hanya untuk pengiriman ini — tidak menyimpan ke
          template company.
        </p>
      </section>

      {/* PDF status + send actions */}
      <section className="flex flex-col gap-3">
        <PdfStatusBadge state={pdfState} onRetry={buildPdf} />

        <button
          type="button"
          onClick={handleShare}
          disabled={!pdfReady || sendState.kind === "sharing" || sendState.kind === "recording"}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink text-[15px] font-semibold text-paper transition-transform active:scale-[0.99] disabled:opacity-60"
        >
          {sendState.kind === "sharing" || sendState.kind === "recording" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {sendState.kind === "sharing" ? "Menyiapkan menu bagikan…" : "Menyimpan…"}
            </>
          ) : pdfBuilding ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Menyiapkan file…
            </>
          ) : pdfError ? (
            <>
              <AlertCircle className="h-4 w-4" strokeWidth={2} />
              PDF gagal — coba lagi di bawah
            </>
          ) : (
            <>
              <MessageCircle className="h-4 w-4" strokeWidth={2} />
              Kirim ke WhatsApp
            </>
          )}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!pdfReady}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper text-[13.5px] font-medium text-ink active:bg-paper-2 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            Unduh PDF
          </button>
          <button
            type="button"
            onClick={copyMessage}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper text-[13.5px] font-medium text-ink active:bg-paper-2"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
            Salin pesan
          </button>
        </div>

        {sendState.kind === "cancelled" && (
          <InlineNotice tone="neutral">
            Dibatalkan. Invoice masih draft. Coba kirim lagi kapan saja.
          </InlineNotice>
        )}

        {sendState.kind === "unsupported" && (
          <UnsupportedFallback
            whatsappUrl={whatsappFallbackUrl}
            onDownload={handleDownload}
            downloadReady={pdfReady}
          />
        )}

        {sendState.kind === "record_failed" && (
          <div className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5 text-[13px] text-danger">
            <p className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{sendState.msg} Share sudah terjadi — tidak perlu share ulang.</span>
            </p>
            <button
              type="button"
              onClick={retryRecord}
              className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-md border border-danger/30 bg-paper px-3 text-[12.5px] font-medium text-danger active:bg-danger/10"
            >
              <RefreshCcw className="h-3 w-3" strokeWidth={2} />
              Coba catat lagi
            </button>
          </div>
        )}
      </section>

      {quota && (
        <p className="text-center font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
          Kuota bulan ini: {quota.used}/{quota.limit}
          {quota.already_counted && " · invoice ini sudah terhitung"}
        </p>
      )}
    </div>
  );
}

const PHASE_LABEL: Record<PdfPhase, string> = {
  "loading-libs": "Memuat modul PDF…",
  "rendering-dom": "Menyusun tata letak…",
  "waiting-fonts": "Menunggu font & gambar…",
  "snapshotting": "Mengambil snapshot halaman…",
  "encoding": "Mengenkripsi file PDF…",
  "done": "Selesai",
};

function PdfStatusBadge({
  state,
  onRetry,
}: {
  state:
    | { kind: "idle" }
    | { kind: "building"; phase: PdfPhase }
    | { kind: "ready"; pdf: PdfResult }
    | { kind: "error"; msg: string };
  onRetry: () => void;
}) {
  if (state.kind === "idle") return null;
  if (state.kind === "building") {
    return (
      <p className="inline-flex items-center gap-2 text-[12.5px] text-ink-3">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        {PHASE_LABEL[state.phase]}
      </p>
    );
  }
  if (state.kind === "error") {
    return (
      <div className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">
        <p className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          Gagal buat PDF: {state.msg}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-md border border-danger/30 bg-paper px-3 text-[12.5px] font-medium text-danger"
        >
          <RefreshCcw className="h-3 w-3" strokeWidth={2} /> Coba lagi
        </button>
      </div>
    );
  }
  const kb = (state.pdf.bytes / 1024).toFixed(0);
  return (
    <p className="inline-flex items-center gap-2 text-[12px] text-success">
      <Check className="h-3.5 w-3.5" strokeWidth={2} />
      File siap · {state.pdf.pages} hal · {kb} KB
    </p>
  );
}

function QuotaBlockedCard({ used, limit }: { used: number; limit: number }) {
  return (
    <div className="rounded-xl border border-danger/30 bg-danger/5 p-5 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-danger">
        Kuota bulan ini habis
      </p>
      <h3 className="mt-2 text-[20px] font-bold tracking-[-0.02em] text-ink">
        {used}/{limit} invoice sudah dibagikan
      </h3>
      <p className="mt-2 text-[13px] text-ink-3">
        Draft tetap tersimpan. Upgrade paket untuk kirim invoice tak terbatas,
        atau tunggu reset tanggal 1.
      </p>
      <a
        href="/plans"
        className="mt-4 inline-flex h-11 items-center gap-2 rounded-md bg-ink px-5 text-[14px] font-semibold text-paper"
      >
        Lihat paket
      </a>
    </div>
  );
}

function InlineNotice({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "neutral";
}) {
  const classes =
    tone === "neutral" ? "border-line bg-paper-2 text-ink-2" : "";
  return (
    <div className={`rounded-md border px-3 py-2 text-[12.5px] ${classes}`}>
      {children}
    </div>
  );
}

function UnsupportedFallback({
  whatsappUrl,
  onDownload,
  downloadReady,
}: {
  whatsappUrl: string | null;
  onDownload: () => void;
  downloadReady: boolean;
}) {
  return (
    <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-3 text-[13px] text-ink-2 dark:border-amber-400/30 dark:bg-amber-400/5">
      <p className="font-medium text-ink">Share tidak didukung di perangkat ini.</p>
      <p className="mt-1 text-ink-3">
        Pakai cadangan: unduh PDF dulu, lalu lampirkan di WhatsApp secara manual.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onDownload}
          disabled={!downloadReady}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper text-[13px] font-medium text-ink active:bg-paper-2 disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
          Unduh PDF
        </button>
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md text-paper text-[13px] font-semibold active:scale-[0.99]"
            style={{ background: "var(--color-wa)" }}
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} />
            Buka WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
