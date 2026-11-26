"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CloudOff,
  Loader2,
  AlertCircle,
  Plus,
  Trash2,
  Minus,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import { calcTotals, parseRupiahInput, formatRupiahInput } from "@/lib/calc";
import { rupiah, fmtDate } from "@/lib/format";
import { buildRenderContext, renderInvoiceHtml } from "@/lib/templates/render";
import { prefetchPdfDeps } from "@/lib/pdf";
import { saveDraftAction } from "./actions";
import StepPreview from "./StepPreview";
import A4Preview from "@/components/app/A4Preview";

export type WizardBootstrap = {
  step: number;
  invoice: {
    id: string;
    company_id: string;
    client_id: string;
    issue_date: string;
    due_date: string | null;
    number: string | null;
    notes: string | null;
    payment_terms: string | null;
    tax_enabled: boolean;
    tax_rate: number;
    discount_type: "percent" | "amount" | null;
    discount_value: number;
    dp_percent: number;
    subtotal: number;
    discount_amount: number;
    tax_amount: number;
    total: number;
    layout_config: Record<string, unknown>;
    template_version_id: string | null;
  };
  items: Array<{
    id?: string;
    position: number;
    name: string;
    platform: string | null;
    quantity: number;
    unit_price: number;
    discount_value: number;
  }>;
  companies: Array<{ id: string; name: string; invoice_prefix: string; next_number: number }>;
  clients: Array<{ id: string; name: string; whatsapp: string | null }>;
  templates: Array<{
    version_id: string;
    version: number;
    slug: string;
    name: string;
    html: string;
    css: string;
    default_config: Record<string, unknown>;
    config_schema: Record<string, unknown>;
  }>;
  currentCompany: {
    name: string;
    address: string | null;
    npwp: string | null;
    bank_account: string | null;
    invoice_prefix: string | null;
    social_handles: Record<string, string>;
    logo_path: string | null;
    qris_path: string | null;
    signature_path: string | null;
    wa_template: string | null;
  } | null;
  currentClient: {
    name: string;
    whatsapp: string | null;
    notes: string | null;
  } | null;
};

type WizardState = WizardBootstrap["invoice"] & {
  items: WizardBootstrap["items"];
};

const STEP_LABELS = ["Siapa", "Item", "Rincian", "Tampilan", "Pratinjau"];
const LAST_STEP = STEP_LABELS.length;

export default function WizardClient({ bootstrap }: { bootstrap: WizardBootstrap }) {
  const router = useRouter();

  const [state, setState] = useState<WizardState>({
    ...bootstrap.invoice,
    items: bootstrap.items,
  });
  // Step lives in client state so navigating between steps is instant (no server
  // round-trip to re-fetch bootstrap data). URL is synced via history.pushState
  // so Back / forward and deep-links still work.
  const [step, setStep] = useState<number>(() =>
    Math.min(LAST_STEP, Math.max(1, bootstrap.step)),
  );
  // Deep-link entry step (e.g. /send → ?step=5). Back from this step returns
  // to the invoice detail instead of walking the user back through earlier steps
  // they never saw in this session.
  const entryStep = useRef<number>(
    Math.min(LAST_STEP, Math.max(1, bootstrap.step)),
  );
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [online, setOnline] = useState(true);
  const latestStateRef = useRef(state);
  useEffect(() => {
    latestStateRef.current = state;
  }, [state]);

  useEffect(() => {
    // Client-only initial read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const currentCompany = bootstrap.companies.find((c) => c.id === state.company_id);
  const currentClient = bootstrap.clients.find((c) => c.id === state.client_id);
  const currentTemplate = bootstrap.templates.find(
    (t) => t.version_id === state.template_version_id,
  );

  // Running totals (client preview; server recomputes authoritatively).
  const totals = useMemo(
    () =>
      calcTotals({
        items: state.items.map((it) => ({
          quantity: it.quantity,
          unit_price: it.unit_price,
          discount_value: it.discount_value,
        })),
        tax_enabled: state.tax_enabled,
        tax_rate: state.tax_rate,
        discount_type: state.discount_type,
        discount_value: state.discount_value,
        dp_percent: state.dp_percent,
      }),
    [state],
  );

  // ---- Autosave ----
  const saveTimer = useRef<number | null>(null);
  const performSave = useCallback(async () => {
    const snapshot = latestStateRef.current;
    if (!navigator.onLine) {
      setSaveStatus("error");
      return;
    }
    setSaveStatus("saving");
    const res = await saveDraftAction(snapshot.id, {
      client_id: snapshot.client_id,
      company_id: snapshot.company_id,
      issue_date: snapshot.issue_date,
      due_date: snapshot.due_date,
      number: snapshot.number,
      tax_enabled: snapshot.tax_enabled,
      tax_rate: snapshot.tax_rate,
      discount_type: snapshot.discount_type,
      discount_value: snapshot.discount_value,
      dp_percent: snapshot.dp_percent,
      notes: snapshot.notes,
      payment_terms: snapshot.payment_terms,
      template_version_id: snapshot.template_version_id ?? undefined,
      layout_config: snapshot.layout_config,
      items: snapshot.items.map((it) => ({
        name: it.name,
        platform: it.platform as "instagram" | "tiktok" | "youtube" | "lainnya" | null | undefined,
        quantity: it.quantity,
        unit_price: it.unit_price,
        discount_value: it.discount_value,
      })),
    });
    setSaveStatus(res.ok ? "saved" : "error");
  }, []);

  const scheduleSave = useCallback(() => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setSaveStatus("saving");
    saveTimer.current = window.setTimeout(() => void performSave(), 800);
  }, [performSave]);

  // Fire save on state changes (skip initial render).
  const initialRef = useRef(true);
  useEffect(() => {
    if (initialRef.current) {
      initialRef.current = false;
      return;
    }
    scheduleSave();
  }, [state, scheduleSave]);

  // Save on blur-away / visibility / unload.
  useEffect(() => {
    const flush = () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      void performSave();
    };
    const vis = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("blur", flush);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("blur", flush);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [performSave]);

  function goStep(next: number) {
    // From the preview step, going "forward" means finishing: save + detail.
    if (next > LAST_STEP) {
      (async () => {
        if (saveTimer.current) window.clearTimeout(saveTimer.current);
        await performSave();
        router.push(`/invoices/${state.id}`);
      })();
      return;
    }
    const bounded = Math.min(LAST_STEP, Math.max(1, next));
    setStep(bounded);
    // Keep URL in sync without triggering a server re-fetch.
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("step", String(bounded));
      window.history.pushState(null, "", url.toString());
    } catch {
      // ignore (e.g. SSR, no-op)
    }
  }

  // Warm up PDF toolchain the moment the user hits step 4 (one step before
  // preview). The imports resolve in the background so step 5 feels fast.
  useEffect(() => {
    if (step === 4) prefetchPdfDeps();
  }, [step]);

  // Sync step when user taps the browser Back button.
  useEffect(() => {
    const onPop = () => {
      try {
        const sp = new URLSearchParams(window.location.search);
        const n = parseInt(sp.get("step") ?? "1", 10);
        if (Number.isFinite(n)) {
          setStep(Math.min(LAST_STEP, Math.max(1, n)));
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return (
    <>
      <WizardHeader
        step={step}
        entryStep={entryStep.current}
        onBack={() => goStep(step - 1)}
        onExitToDetail={() => router.push(`/invoices/${state.id}`)}
        onExitToList={() => router.push("/invoices")}
      />

      <StepIndicator step={step} />

      {!online && <OfflineBanner />}

      <main className="px-4 pt-4 sm:px-6" style={{ paddingBottom: "140px" }}>
        {step === 1 && (
          <StepWho
            bootstrap={bootstrap}
            state={state}
            setState={setState}
            currentCompany={currentCompany}
            currentClient={currentClient}
          />
        )}
        {step === 2 && <StepItems state={state} setState={setState} />}
        {step === 3 && (
          <StepDetails
            state={state}
            setState={setState}
            currentCompany={currentCompany}
          />
        )}
        {step === 4 && (
          <StepAppearance
            bootstrap={bootstrap}
            state={state}
            setState={setState}
            currentTemplate={currentTemplate}
          />
        )}
        {step === 5 && (
          <StepPreview
            invoice={{
              id: state.id,
              number: state.number,
              issue_date: state.issue_date,
              due_date: state.due_date,
              notes: state.notes,
              payment_terms: state.payment_terms,
              tax_enabled: state.tax_enabled,
              tax_rate: state.tax_rate,
              discount_type: state.discount_type,
              discount_value: state.discount_value,
              dp_percent: state.dp_percent,
              layout_config: state.layout_config,
              items: state.items.map((it) => ({
                name: it.name,
                platform: it.platform,
                quantity: it.quantity,
                unit_price: it.unit_price,
                discount_value: it.discount_value,
              })),
            }}
            company={bootstrap.currentCompany}
            client={bootstrap.currentClient}
            template={currentTemplate}
          />
        )}
      </main>

      {/* Bottom bar only on steps 1-4. Step 5 has its own send CTAs. */}
      {step < LAST_STEP && (
        <BottomBar
          step={step}
          total={totals.total}
          saveStatus={saveStatus}
          canGoNext={canGoNext(step, state)}
          onNext={() => goStep(step + 1)}
        />
      )}
    </>
  );
}

function canGoNext(step: number, s: WizardState): boolean {
  if (step === 1) return !!s.client_id && !!s.company_id;
  if (step === 2) return s.items.length > 0;
  return true;
}

// ---------------------------------------------------------------------------
// Chrome
// ---------------------------------------------------------------------------
function WizardHeader({
  step,
  entryStep,
  onBack,
  onExitToDetail,
  onExitToList,
}: {
  step: number;
  entryStep: number;
  onBack: () => void;
  onExitToDetail: () => void;
  onExitToList: () => void;
}) {
  // Back behavior:
  // - At step 1: exit to invoice list (unchanged for new-invoice flow).
  // - At deep-link entry step (> 1): exit to invoice detail — the user came
  //   from there via /send, so we return them there instead of walking them
  //   through steps they never saw.
  // - Otherwise: previous wizard step.
  const atDeepLinkEntry = step === entryStep && entryStep > 1;
  const handler =
    step === 1 ? onExitToList : atDeepLinkEntry ? onExitToDetail : onBack;
  const label =
    step === 1 ? "Keluar" : atDeepLinkEntry ? "Kembali" : "Langkah sebelumnya";

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-14 w-full max-w-[960px] items-center gap-2 px-3 sm:px-6">
        <button
          type="button"
          aria-label={label}
          onClick={handler}
          className="flex h-11 w-11 items-center justify-center rounded-md text-ink active:bg-paper-2"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={1.75} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            Langkah {step} dari {STEP_LABELS.length}
          </p>
          <h1 className="truncate text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
            {STEP_LABELS[step - 1]}
          </h1>
        </div>
      </div>
    </header>
  );
}

function StepIndicator({ step }: { step: number }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={step}
      aria-valuemin={1}
      aria-valuemax={LAST_STEP}
      className="sticky top-14 z-20 flex h-1 gap-1 bg-paper px-4 pt-safe sm:px-6"
    >
      {Array.from({ length: LAST_STEP }, (_, i) => i + 1).map((n) => (
        <span
          key={n}
          className={`h-full flex-1 rounded-full ${
            n <= step ? "bg-ink" : "bg-line"
          }`}
        />
      ))}
    </div>
  );
}

function OfflineBanner() {
  return (
    <div
      role="alert"
      className="mx-4 mt-3 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[13px] text-ink sm:mx-6 dark:border-amber-400/30 dark:bg-amber-400/5"
    >
      <CloudOff className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
      <span>
        Kamu sedang offline. Perubahan tidak tersimpan sampai internet
        kembali.
      </span>
    </div>
  );
}

function BottomBar({
  total,
  saveStatus,
  canGoNext,
  onNext,
}: {
  step: number;
  total: number;
  saveStatus: "idle" | "saving" | "saved" | "error";
  canGoNext: boolean;
  onNext: () => void;
}) {
  // Bottom bar is only shown on steps 1-4. All of them progress forward.
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 backdrop-blur-md"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex max-w-[560px] items-center gap-3 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            Total berjalan
          </p>
          <p className="truncate font-mono text-[17px] font-bold tabular-nums tracking-[-0.02em] text-ink">
            {rupiah(total)}
          </p>
          <SaveBadge status={saveStatus} />
        </div>
        <button
          type="button"
          onClick={onNext}
          disabled={!canGoNext}
          className="inline-flex h-12 min-w-[120px] items-center justify-center gap-2 rounded-md bg-ink px-5 text-[14.5px] font-semibold text-paper transition-transform active:scale-[0.98] disabled:opacity-50"
        >
          Lanjut
          <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

function SaveBadge({ status }: { status: "idle" | "saving" | "saved" | "error" }) {
  if (status === "idle") return null;
  const cfg =
    status === "saving"
      ? { Icon: Loader2, label: "Menyimpan…", cls: "text-muted animate-spin" }
      : status === "saved"
        ? { Icon: Check, label: "Tersimpan", cls: "text-success" }
        : { Icon: AlertCircle, label: "Gagal menyimpan", cls: "text-danger" };
  const Icon = cfg.Icon;
  return (
    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted">
      <Icon className={`h-3 w-3 ${cfg.cls}`} strokeWidth={2} />
      {cfg.label}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Step 1 — Siapa
// ---------------------------------------------------------------------------
function StepWho({
  bootstrap,
  state,
  setState,
  currentCompany,
  currentClient,
}: {
  bootstrap: WizardBootstrap;
  state: WizardState;
  setState: React.Dispatch<React.SetStateAction<WizardState>>;
  currentCompany: WizardBootstrap["companies"][number] | undefined;
  currentClient: WizardBootstrap["clients"][number] | undefined;
}) {
  return (
    <div className="flex flex-col gap-5">
      {bootstrap.companies.length > 1 && (
        <section>
          <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            Profil bisnis
          </p>
          <div className="flex flex-wrap gap-2">
            {bootstrap.companies.map((c) => {
              const active = c.id === state.company_id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setState((s) => ({ ...s, company_id: c.id }))}
                  className={`inline-flex h-11 items-center rounded-full border px-4 text-[13px] font-medium ${
                    active
                      ? "border-ink bg-ink text-paper"
                      : "border-line-strong bg-paper text-ink-2"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <ClientPicker
        clients={bootstrap.clients}
        selectedId={state.client_id}
        currentClient={currentClient}
        currentCompanyName={currentCompany?.name}
        onSelect={(id) => setState((s) => ({ ...s, client_id: id }))}
      />
    </div>
  );
}

function ClientPicker({
  clients,
  selectedId,
  currentClient,
  currentCompanyName,
  onSelect,
}: {
  clients: WizardBootstrap["clients"];
  selectedId: string;
  currentClient: WizardBootstrap["clients"][number] | undefined;
  currentCompanyName: string | undefined;
  onSelect: (id: string) => void;
}) {
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState("");

  const term = q.trim().toLowerCase();
  const filtered = term
    ? clients.filter(
        (c) =>
          c.name.toLowerCase().includes(term) ||
          (c.whatsapp ?? "").toLowerCase().includes(term),
      )
    : clients;

  return (
    <section>
      <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
        Klien yang ditagih
      </p>

      <div className="rounded-xl border border-line bg-paper">
        <div className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-paper-2 text-[13px] font-semibold text-ink">
            {currentClient?.name?.slice(0, 2).toUpperCase() ?? "?"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] font-medium text-ink">
              {currentClient?.name ?? "—"}
            </p>
            {currentClient?.whatsapp && (
              <p className="truncate font-mono text-[12px] tabular-nums text-ink-3">
                {currentClient.whatsapp}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setPicking((v) => !v)}
            aria-expanded={picking}
            className="inline-flex h-10 items-center rounded-md border border-line-strong bg-paper px-3 text-[13px] font-medium text-ink active:bg-paper-2"
          >
            {picking ? (
              <>
                <X className="mr-1 h-3.5 w-3.5" strokeWidth={1.75} />
                Tutup
              </>
            ) : (
              "Ganti"
            )}
          </button>
        </div>

        {picking && (
          <div className="border-t border-line p-3">
            <label className="relative mb-2 flex items-center">
              <span className="sr-only">Cari klien</span>
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 h-4 w-4 text-muted"
                strokeWidth={1.75}
              />
              <input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama atau nomor…"
                className="h-11 w-full rounded-md border border-line-strong bg-paper pl-9 pr-3 text-[14.5px] text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none"
              />
            </label>

            <ul className="max-h-64 overflow-y-auto rounded-md border border-line bg-paper-2/40">
              {filtered.length === 0 ? (
                <li className="px-3 py-4 text-center text-[13px] text-ink-3">
                  Tidak ada klien yang cocok.
                </li>
              ) : (
                filtered.map((c, i) => {
                  const active = c.id === selectedId;
                  return (
                    <li
                      key={c.id}
                      className={i > 0 ? "border-t border-line" : ""}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(c.id);
                          setPicking(false);
                          setQ("");
                        }}
                        className={`flex w-full items-center gap-3 px-3 py-3 text-left active:bg-paper-2 ${
                          active ? "bg-paper-2" : ""
                        }`}
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-paper text-[12px] font-semibold text-ink">
                          {c.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-medium text-ink">
                            {c.name}
                          </p>
                          {c.whatsapp && (
                            <p className="truncate font-mono text-[11.5px] tabular-nums text-ink-3">
                              {c.whatsapp}
                            </p>
                          )}
                        </div>
                        {active && (
                          <Check className="h-4 w-4 text-ink" strokeWidth={2} />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            <Link
              href="/clients/new"
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-dashed border-line-strong bg-paper text-[13.5px] font-medium text-ink active:bg-paper-2"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              Tambah klien baru
            </Link>
          </div>
        )}
      </div>

      <p className="mt-2 text-[12px] text-ink-3">
        Dari <span className="font-medium text-ink">{currentCompanyName}</span>.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Step 2 — Items
// ---------------------------------------------------------------------------
function StepItems({
  state,
  setState,
}: {
  state: WizardState;
  setState: React.Dispatch<React.SetStateAction<WizardState>>;
}) {
  function addItem() {
    setState((s) => ({
      ...s,
      items: [
        ...s.items,
        {
          position: s.items.length,
          name: "",
          platform: null,
          quantity: 1,
          unit_price: 0,
          discount_value: 0,
        },
      ],
    }));
  }

  function updateItem(idx: number, patch: Partial<WizardState["items"][number]>) {
    setState((s) => ({
      ...s,
      items: s.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  }

  function removeItem(idx: number) {
    setState((s) => ({
      ...s,
      items: s.items.filter((_, i) => i !== idx),
    }));
  }

  return (
    <div className="flex flex-col gap-3">
      {state.items.length === 0 && (
        <div className="rounded-xl border border-dashed border-line-strong bg-paper-2/40 px-4 py-6 text-center">
          <p className="text-[13.5px] text-ink-3">
            Belum ada item. Tambah sesuai jasa yang kamu berikan.
          </p>
        </div>
      )}

      {state.items.map((it, idx) => (
        <ItemCard
          key={idx}
          item={it}
          onChange={(patch) => updateItem(idx, patch)}
          onRemove={() => removeItem(idx)}
        />
      ))}

      <button
        type="button"
        onClick={addItem}
        disabled={state.items.length >= 50}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-dashed border-line-strong bg-paper text-[14px] font-medium text-ink active:bg-paper-2 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" strokeWidth={2} />
        Tambah item
      </button>
      {state.items.length >= 50 && (
        <p className="text-[12px] text-ink-3">
          Batas 50 item per invoice.
        </p>
      )}
    </div>
  );
}

function ItemCard({
  item,
  onChange,
  onRemove,
}: {
  item: WizardState["items"][number];
  onChange: (patch: Partial<WizardState["items"][number]>) => void;
  onRemove: () => void;
}) {
  const [priceDisplay, setPriceDisplay] = useState(
    item.unit_price > 0 ? formatRupiahInput(item.unit_price) : "",
  );
  const lineTotal = Math.max(
    0,
    item.quantity * item.unit_price - item.discount_value,
  );

  return (
    <article className="overflow-hidden rounded-xl border border-line bg-paper">
      {/* Row 1: name + delete */}
      <div className="flex items-start gap-2 px-4 pt-4">
        <input
          type="text"
          value={item.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="Nama item (mis. Konten IG reels)"
          className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-paper px-3 text-[14.5px] text-ink focus:border-ink focus:outline-none"
        />
        <button
          type="button"
          aria-label="Hapus item"
          onClick={onRemove}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-danger active:bg-danger/10"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* Row 2: qty + price, side-by-side on narrow screens with wrap */}
      <div className="mt-4 grid grid-cols-[auto_1fr] items-end gap-3 px-4">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Jumlah
          </span>
          <div className="flex h-11 items-stretch overflow-hidden rounded-md border border-line-strong bg-paper">
            <button
              type="button"
              aria-label="Kurangi jumlah"
              onClick={() => onChange({ quantity: Math.max(0.5, item.quantity - 1) })}
              className="flex w-10 items-center justify-center text-ink active:bg-paper-2"
            >
              <Minus className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0.5"
              value={item.quantity}
              onChange={(e) =>
                onChange({ quantity: Math.max(0.5, Number(e.target.value) || 1) })
              }
              className="w-10 border-x border-line bg-transparent text-center text-[14.5px] tabular-nums text-ink focus:outline-none"
            />
            <button
              type="button"
              aria-label="Tambah jumlah"
              onClick={() => onChange({ quantity: item.quantity + 1 })}
              className="flex w-10 items-center justify-center text-ink active:bg-paper-2"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            Harga satuan
          </span>
          <div className="flex h-11 min-w-0 items-stretch overflow-hidden rounded-md border border-line-strong bg-paper focus-within:border-ink">
            <span className="flex items-center pl-3 font-mono text-[12px] text-muted">
              Rp
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={priceDisplay}
              onChange={(e) => {
                const n = parseRupiahInput(e.target.value);
                setPriceDisplay(formatRupiahInput(n));
                onChange({ unit_price: n });
              }}
              placeholder="0"
              className="h-full min-w-0 flex-1 bg-transparent px-2 font-mono text-[14.5px] tabular-nums text-ink placeholder:text-muted/60 focus:outline-none"
            />
          </div>
        </label>
      </div>

      {/* Row 3: line subtotal pinned to a subtle footer */}
      <div className="mt-4 flex items-center justify-between border-t border-line bg-paper-2/40 px-4 py-2.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          Subtotal
        </span>
        <span className="font-mono text-[14px] font-semibold tabular-nums text-ink">
          {rupiah(lineTotal)}
        </span>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Step 3 — Rincian
// ---------------------------------------------------------------------------
function StepDetails({
  state,
  setState,
  currentCompany,
}: {
  state: WizardState;
  setState: React.Dispatch<React.SetStateAction<WizardState>>;
  currentCompany: WizardBootstrap["companies"][number] | undefined;
}) {
  function setIssue(d: string) {
    setState((s) => ({ ...s, issue_date: d }));
  }
  function setDue(d: string | null) {
    setState((s) => ({ ...s, due_date: d }));
  }
  function setDueFromToday(days: number) {
    const base = new Date(state.issue_date);
    base.setDate(base.getDate() + days);
    setDue(base.toISOString().slice(0, 10));
  }

  const nextPreview =
    currentCompany?.invoice_prefix +
    String(currentCompany?.next_number ?? 1).padStart(4, "0");

  return (
    <div className="flex flex-col gap-5">
      <section>
        <p className="mb-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
          Tanggal
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] text-ink-2">Terbit</span>
            <input
              type="date"
              value={state.issue_date}
              onChange={(e) => setIssue(e.target.value)}
              className="h-11 rounded-md border border-line-strong bg-paper px-3 text-[14.5px]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] text-ink-2">Jatuh tempo</span>
            <input
              type="date"
              value={state.due_date ?? ""}
              min={state.issue_date}
              onChange={(e) => setDue(e.target.value || null)}
              className="h-11 rounded-md border border-line-strong bg-paper px-3 text-[14.5px]"
            />
          </label>
        </div>
        <div className="mt-2 flex gap-2">
          {[7, 14, 30].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setDueFromToday(n)}
              className="h-9 rounded-full border border-line-strong bg-paper px-3 text-[12.5px] font-medium text-ink-2"
            >
              {n} hari
            </button>
          ))}
        </div>
      </section>

      <section>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            Nomor invoice
          </span>
          <input
            type="text"
            value={state.number ?? ""}
            onChange={(e) =>
              setState((s) => ({ ...s, number: e.target.value.trim() || null }))
            }
            placeholder={`Auto: ${nextPreview}`}
            className="h-11 rounded-md border border-line-strong bg-paper px-3 font-mono text-[14.5px] tabular-nums text-ink focus:border-ink focus:outline-none"
          />
          <span className="text-[11.5px] text-muted">
            Kosongkan untuk pakai nomor otomatis ({nextPreview}). Nomor dikunci
            saat invoice dibagikan.
          </span>
        </label>
      </section>

      <Toggle
        label="Pajak"
        helper="PPN 11% default. Dihitung setelah diskon."
        checked={state.tax_enabled}
        onToggle={(v) =>
          setState((s) => ({
            ...s,
            tax_enabled: v,
            tax_rate: v && s.tax_rate === 0 ? 11 : s.tax_rate,
          }))
        }
      >
        {state.tax_enabled && (
          <label className="mt-3 flex items-center gap-2 text-[13px] text-ink-2">
            Tarif
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              max="100"
              value={state.tax_rate}
              onChange={(e) =>
                setState((s) => ({ ...s, tax_rate: Number(e.target.value) || 0 }))
              }
              className="h-10 w-20 rounded-md border border-line-strong bg-paper px-3 text-right font-mono text-[14px] tabular-nums focus:border-ink focus:outline-none"
            />
            <span className="text-ink-3">%</span>
          </label>
        )}
      </Toggle>

      <Toggle
        label="Diskon total"
        helper="Potongan harga total. Tidak boleh melebihi subtotal."
        checked={!!state.discount_type}
        onToggle={(v) =>
          setState((s) => ({
            ...s,
            discount_type: v ? "percent" : null,
            discount_value: v ? s.discount_value : 0,
          }))
        }
      >
        {state.discount_type && (
          <div className="mt-3 flex items-center gap-3">
            <div className="flex rounded-md border border-line-strong">
              <button
                type="button"
                onClick={() =>
                  setState((s) => ({ ...s, discount_type: "percent" }))
                }
                className={`h-10 px-3 text-[13px] ${
                  state.discount_type === "percent"
                    ? "bg-ink text-paper"
                    : "bg-paper text-ink-2"
                }`}
              >
                %
              </button>
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, discount_type: "amount" }))}
                className={`h-10 px-3 text-[13px] ${
                  state.discount_type === "amount"
                    ? "bg-ink text-paper"
                    : "bg-paper text-ink-2"
                }`}
              >
                Rp
              </button>
            </div>
            <input
              type="number"
              inputMode="numeric"
              value={state.discount_value}
              onChange={(e) =>
                setState((s) => ({
                  ...s,
                  discount_value: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="h-10 flex-1 rounded-md border border-line-strong bg-paper px-3 font-mono text-[14px] tabular-nums focus:border-ink focus:outline-none"
            />
          </div>
        )}
      </Toggle>

      <Toggle
        label="DP (uang muka)"
        helper="Hanya info di invoice — iflue tidak mencatat uang masuk."
        checked={state.dp_percent > 0}
        onToggle={(v) =>
          setState((s) => ({ ...s, dp_percent: v ? 50 : 0 }))
        }
      >
        {state.dp_percent > 0 && (
          <label className="mt-3 flex items-center gap-2 text-[13px] text-ink-2">
            DP
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={state.dp_percent}
              onChange={(e) =>
                setState((s) => ({ ...s, dp_percent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))
              }
              className="h-10 w-20 rounded-md border border-line-strong bg-paper px-3 text-right font-mono text-[14px] tabular-nums focus:border-ink focus:outline-none"
            />
            <span className="text-ink-3">%</span>
          </label>
        )}
      </Toggle>

      <label className="flex flex-col gap-1">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
          Catatan
        </span>
        <textarea
          value={state.notes ?? ""}
          onChange={(e) =>
            setState((s) => ({ ...s, notes: e.target.value || null }))
          }
          placeholder="Misal: Terima kasih sudah bekerja sama."
          rows={3}
          className="rounded-md border border-line-strong bg-paper px-3 py-2 text-[14.5px] text-ink focus:border-ink focus:outline-none"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
          Syarat pembayaran
        </span>
        <textarea
          value={state.payment_terms ?? ""}
          onChange={(e) =>
            setState((s) => ({ ...s, payment_terms: e.target.value || null }))
          }
          placeholder="Transfer ke rekening BCA 456-889-7012 a.n. ..."
          rows={2}
          className="rounded-md border border-line-strong bg-paper px-3 py-2 text-[14.5px] text-ink focus:border-ink focus:outline-none"
        />
        <div className="mt-1 flex flex-wrap gap-2">
          {["Bayar penuh di awal", "DP 50% di awal, sisa saat selesai", "Jatuh tempo 7 hari dari terbit"].map(
            (preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setState((s) => ({ ...s, payment_terms: preset }))}
                className="h-8 rounded-full border border-line-strong bg-paper px-3 text-[11.5px] font-medium text-ink-2"
              >
                {preset}
              </button>
            ),
          )}
        </div>
      </label>

      {state.due_date && (
        <p className="text-[12px] text-ink-3">
          Jatuh tempo: {fmtDate(state.due_date)}
        </p>
      )}
    </div>
  );
}

function Toggle({
  label,
  helper,
  checked,
  onToggle,
  children,
}: {
  label: string;
  helper?: string;
  checked: boolean;
  onToggle: (v: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-paper p-4">
      <label className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-medium text-ink">{label}</p>
          {helper && (
            <p className="mt-0.5 text-[12px] text-ink-3">{helper}</p>
          )}
        </div>
        <span
          role="switch"
          aria-checked={checked}
          tabIndex={0}
          onClick={() => onToggle(!checked)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              onToggle(!checked);
            }
          }}
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
            checked ? "border-ink bg-ink" : "border-line-strong bg-paper-2"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-paper transition-transform ${
              checked ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </span>
      </label>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Step 4 — Tampilan
// ---------------------------------------------------------------------------
function StepAppearance({
  bootstrap,
  state,
  setState,
  currentTemplate,
}: {
  bootstrap: WizardBootstrap;
  state: WizardState;
  setState: React.Dispatch<React.SetStateAction<WizardState>>;
  currentTemplate: WizardBootstrap["templates"][number] | undefined;
}) {
  const font =
    (state.layout_config?.font_family as string | undefined) ??
    (currentTemplate?.default_config?.font_family as string | undefined) ??
    "Inter";

  return (
    <div className="flex flex-col gap-5">
      <section>
        <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
          Template
        </p>
        <div
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-2 sm:-mx-6 sm:px-6"
          style={{ scrollPaddingLeft: "16px", scrollPaddingRight: "16px" }}
        >
          {bootstrap.templates.map((t) => {
            const active = t.version_id === state.template_version_id;
            const tAccent =
              (t.default_config.accent_color as string | undefined) ?? "#111";
            const tFont =
              (t.default_config.font_family as string | undefined) ?? "Inter";
            return (
              <button
                key={t.version_id}
                type="button"
                onClick={() =>
                  setState((s) => ({
                    ...s,
                    template_version_id: t.version_id,
                    layout_config: {
                      ...(t.default_config as Record<string, unknown>),
                      ...s.layout_config,
                    },
                  }))
                }
                className={`flex shrink-0 snap-start flex-col rounded-xl border p-2 text-left transition-colors ${
                  active ? "border-ink" : "border-line-strong bg-paper"
                }`}
                style={{ width: 150 }}
                aria-pressed={active}
              >
                <TemplateThumbnail accent={tAccent} font={tFont} />
                <p className="mt-2 text-[13px] font-semibold text-ink">
                  {t.name}
                </p>
                <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted">
                  {tFont}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-paper p-4">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">
            Pratinjau
          </p>
          {currentTemplate && (
            <p className="text-[11.5px] text-ink-3">
              {currentTemplate.name} · {font}
            </p>
          )}
        </div>
        <MiniPreviewIframe
          template={currentTemplate}
          invoice={state}
          company={bootstrap.currentCompany}
          client={bootstrap.currentClient}
        />
        <p className="mt-2 text-[11.5px] text-muted">
          Data minim — logo, rekening, dan QRIS akan muncul kalau kamu
          lengkapi di Profil bisnis.
        </p>
      </section>
    </div>
  );
}

function MiniPreviewIframe({
  template,
  invoice,
  company,
  client,
}: {
  template: WizardBootstrap["templates"][number] | undefined;
  invoice: WizardState;
  company: WizardBootstrap["currentCompany"];
  client: WizardBootstrap["currentClient"];
}) {
  const html = useMemo(() => {
    if (!template) return "";
    if (!company || !client) return "";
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
      // Preview is client-side; we have no signed URLs to permit here, so images
      // are stripped. That matches what will happen for new users without uploads.
      signedImageOrigins: [],
    });
    return renderInvoiceHtml(
      { html: template.html, css: template.css, default_config: template.default_config },
      ctx,
    );
  }, [template, invoice, company, client]);

  if (!template) {
    return (
      <p className="mt-3 text-[13px] text-ink-3">Pilih template dulu untuk lihat pratinjau.</p>
    );
  }
  if (!company || !client) {
    return (
      <p className="mt-3 text-[13px] text-ink-3">
        Data company atau klien belum lengkap — pratinjau tidak bisa dirender.
      </p>
    );
  }

  return <A4Preview html={html} className="mt-3" />;
}

function TemplateThumbnail({ accent, font }: { accent: string; font: string }) {
  return (
    <div
      aria-hidden
      className="relative h-[180px] w-full overflow-hidden rounded-md border border-line bg-white"
      style={{ fontFamily: `'${font}', ui-sans-serif, system-ui, sans-serif` }}
    >
      {/* Accent bar at top */}
      <div
        className="absolute inset-x-0 top-0 h-[22px]"
        style={{ background: accent }}
      />
      {/* "INVOICE" label */}
      <div
        className="absolute left-2 top-[26px] text-[8px] font-bold tracking-widest"
        style={{ color: "#0b0d10" }}
      >
        INVOICE
      </div>
      {/* Fake number */}
      <div
        className="absolute right-2 top-[26px] font-mono text-[7px]"
        style={{ color: "#6b7280" }}
      >
        #INV-0001
      </div>
      {/* Fake address lines */}
      <div className="absolute left-2 right-2 top-[42px] space-y-1">
        <div className="h-[2px] w-20 rounded" style={{ background: "#1a1a1a" }} />
        <div className="h-[2px] w-16 rounded" style={{ background: "#9ca3af" }} />
        <div className="h-[2px] w-24 rounded" style={{ background: "#9ca3af" }} />
      </div>
      {/* Fake items */}
      <div className="absolute inset-x-2 top-[72px] space-y-1.5">
        <div className="flex items-center justify-between">
          <div
            className="h-[2px] w-20 rounded"
            style={{ background: "#4b5563" }}
          />
          <div
            className="h-[2px] w-8 rounded"
            style={{ background: "#4b5563" }}
          />
        </div>
        <div className="flex items-center justify-between">
          <div
            className="h-[2px] w-16 rounded"
            style={{ background: "#4b5563" }}
          />
          <div
            className="h-[2px] w-8 rounded"
            style={{ background: "#4b5563" }}
          />
        </div>
        <div className="flex items-center justify-between">
          <div
            className="h-[2px] w-24 rounded"
            style={{ background: "#4b5563" }}
          />
          <div
            className="h-[2px] w-8 rounded"
            style={{ background: "#4b5563" }}
          />
        </div>
      </div>
      {/* Total bar */}
      <div className="absolute inset-x-2 bottom-3 flex items-center justify-between rounded-sm px-1.5 py-1" style={{ background: accent + "22" }}>
        <span
          className="text-[7px] font-bold tracking-wide"
          style={{ color: accent }}
        >
          TOTAL
        </span>
        <span
          className="font-mono text-[8px] font-bold"
          style={{ color: accent }}
        >
          Rp—
        </span>
      </div>
    </div>
  );
}
