/**
 * Browser-side PDF generator. Takes a fully-formed HTML document string,
 * renders it inside a hidden off-screen iframe at A4 dimensions, waits for
 * fonts + images, snapshots with html2canvas-pro, and packages as a single
 * (or multi-page) A4 PDF via jsPDF.
 *
 * Trade-off (documented in SECURITY.md): the output is RASTER, not vector.
 * We scale 2× (devicePixelRatio-ish) so text looks sharp on phone screens,
 * accept 400KB–1.2MB per 1-page invoice, and skip rewriting the Mustache
 * template system to react-pdf primitives.
 *
 * The functions are client-only (uses document, iframe). Import them from a
 * Client Component, ideally inside a `useEffect` or a user-gesture handler.
 */

// A4 portrait at 96dpi
const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

/** Race a promise against a timeout — resolves whichever first. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | undefined> {
  return Promise.race([
    p,
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ms)),
  ]);
}

/**
 * Strip external CSS imports / url() font sources so html2canvas-pro's cloned
 * iframe doesn't hang waiting on network fetches our CSP blocks. The output
 * invoice falls back to a system font stack in that case — acceptable
 * trade-off for a working PDF.
 */
function stripExternalCssResources(html: string): string {
  return (
    html
      // @import "https://..."  /  @import url("https://...")
      .replace(/@import\s+(?:url\()?["']?https?:\/\/[^"')]+["']?\)?[^;]*;/g, "")
      // url(https://... ) inside src: (@font-face)
      .replace(/url\(["']?https?:\/\/[^"')]+["']?\)/g, 'url("about:blank")')
      // link rel=stylesheet to external host
      .replace(
        /<link[^>]+rel=["']stylesheet["'][^>]*href=["']https?:\/\/[^"']+["'][^>]*>/gi,
        "",
      )
  );
}

async function waitForFonts(doc: Document): Promise<void> {
  if (!doc.fonts?.ready) return;
  try {
    // We strip external font imports before loading srcdoc, so there's nothing
    // to wait for in practice. Hard 400ms cap keeps the happy path fast.
    await withTimeout(doc.fonts.ready, 400);
  } catch {}
}

/**
 * Warm up the PDF toolchain. Call this from step 4 (one step before preview)
 * so the module parse happens while the user is still picking a template, not
 * after they tap "Lanjut". Safe to call multiple times.
 */
export function prefetchPdfDeps(): void {
  // Fire-and-forget. Dynamic import caches, so generateInvoicePdf() picks up
  // the already-resolved modules instantly later.
  void import("html2canvas-pro");
  void import("jspdf");
}

async function waitForImages(doc: Document): Promise<void> {
  const imgs = Array.from(doc.images ?? []);
  const perImage = imgs.map(
    (img) =>
      new Promise<void>((resolve) => {
        if (img.complete) {
          resolve();
          return;
        }
        img.addEventListener("load", () => resolve(), { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      }),
  );
  // 4s cap for any one image to settle; we render without it rather than hang.
  await withTimeout(Promise.all(perImage), 4000);
}

export type PdfResult = {
  blob: Blob;
  file: File;
  dataUrl: string;
  pages: number;
  bytes: number;
};

export type PdfPhase =
  | "loading-libs"
  | "rendering-dom"
  | "waiting-fonts"
  | "snapshotting"
  | "encoding"
  | "done";

export type PdfProgress = (phase: PdfPhase, meta?: Record<string, unknown>) => void;

/**
 * Render the provided HTML into a PDF File. Resolves when the file is ready
 * in memory (critical for iOS Safari Web Share, which needs the file on the
 * same tick as the user gesture).
 */
export async function generateInvoicePdf(
  html: string,
  filename: string,
  onProgress?: PdfProgress,
): Promise<PdfResult> {
  const report = onProgress ?? (() => {});
  // Lazy-load heavy deps so they don't inflate initial bundle.
  report("loading-libs");
  const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  // 1. Create an iframe positioned off-screen but visible (Safari skips
  //    layout for `display:none` iframes, and html2canvas then captures empty
  //    content). No sandbox — the HTML is ours (Mustache with escaped data),
  //    and sandbox prevents reliable load events in some iOS Safari versions.
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = `${A4_WIDTH_PX}px`;
  iframe.style.height = `${A4_HEIGHT_PX}px`;
  iframe.style.border = "0";
  iframe.style.visibility = "visible";
  iframe.setAttribute("aria-hidden", "true");

  // 2. srcdoc keeps the iframe same-origin so `contentDocument` is accessible
  //    from the parent (blob: URLs assign an opaque origin in modern browsers,
  //    which breaks html2canvas). We strip @import / external stylesheets
  //    first so the browser doesn't sit forever on a blocked font fetch.
  const cleanedHtml = stripExternalCssResources(html);

  document.body.appendChild(iframe);
  iframe.srcdoc = cleanedHtml;

  try {
    report("rendering-dom");
    await new Promise<void>((resolve, reject) => {
      const to = window.setTimeout(() => reject(new Error("iframe load timeout (5s)")), 5000);
      iframe.addEventListener(
        "load",
        () => {
          window.clearTimeout(to);
          resolve();
        },
        { once: true },
      );
      iframe.addEventListener(
        "error",
        () => {
          window.clearTimeout(to);
          reject(new Error("iframe load error"));
        },
        { once: true },
      );
    });
    const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!win || !doc) throw new Error("iframe document unavailable");

    // 3. Wait for fonts + images before snapshotting.
    report("waiting-fonts");
    await waitForFonts(doc);
    await waitForImages(doc);
    // One extra frame for layout to settle.
    await new Promise((r) => requestAnimationFrame(() => r(null)));

    // 4. Snapshot the body at the full content height (at least one A4 page).
    const body = doc.body;
    let contentHeight = Math.max(
      body.scrollHeight,
      body.offsetHeight,
      body.getBoundingClientRect().height,
      A4_HEIGHT_PX, // ensure at least one full A4 page
    );

    // Snap to exact A4 page boundary when the overflow is tiny (<2%).
    // This prevents a nearly-empty second page caused by sub-pixel rounding
    // or flex/padding adding a few extra pixels past 1123px.
    const overshoot = contentHeight % A4_HEIGHT_PX;
    if (overshoot > 0 && overshoot < A4_HEIGHT_PX * 0.02) {
      contentHeight -= overshoot;
    }

    // Scale 1.25× — enough for phone + light printing.
    report("snapshotting");
    const baseOpts = {
      scale: 1.25,
      backgroundColor: "#ffffff" as const,
      useCORS: true,
      allowTaint: false,
      imageTimeout: 1500,
      width: A4_WIDTH_PX,
      height: contentHeight,
      windowWidth: A4_WIDTH_PX,
      windowHeight: contentHeight,
      logging: false,
    };

    // Safari often chokes on html2canvas's default DOM-clone path (the one
    // that previously threw "cloned iframe did not fire its load event"). The
    // foreignObject path bypasses the clone step entirely by rasterizing via
    // SVG's <foreignObject>, which Safari handles reliably. We try that first
    // and fall back to the DOM-clone path if it produces nothing.
    let canvas: HTMLCanvasElement;
    try {
      canvas = await html2canvas(body, {
        ...baseOpts,
        foreignObjectRendering: true,
      });
      // Some Safari versions return an all-white canvas via foreignObject when
      // certain CSS features aren't supported. Fallback if the canvas is
      // suspiciously empty (first pixel transparent / white).
      const probeCtx = canvas.getContext("2d");
      if (probeCtx) {
        const px = probeCtx.getImageData(0, 0, 1, 1).data;
        const looksEmpty = px[3] === 0 || (px[0] === 255 && px[1] === 255 && px[2] === 255 && px[3] === 255);
        if (looksEmpty && canvas.width > 1 && canvas.height > 1) {
          // Secondary probe mid-canvas
          const mid = probeCtx.getImageData(
            Math.floor(canvas.width / 2),
            Math.floor(Math.min(canvas.height, 200)),
            1,
            1,
          ).data;
          const midLooksEmpty = mid[3] === 0 || (mid[0] === 255 && mid[1] === 255 && mid[2] === 255);
          if (midLooksEmpty) throw new Error("foreignObject snapshot empty");
        }
      }
    } catch {
      canvas = await html2canvas(body, {
        ...baseOpts,
        foreignObjectRendering: false,
      });
    }

    // 5. Build PDF — A4 at 96dpi. jsPDF uses mm by default. Page = 210×297mm.
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const pageW = pdf.internal.pageSize.getWidth();    // 210
    const pageH = pdf.internal.pageSize.getHeight();   // 297

    // One rendered pixel of canvas = (canvas.height mm / rendered A4 height mm)
    // We know canvas.width corresponds to pageW (210mm). Convert:
    const mmPerPx = pageW / canvas.width;
    const totalMm = canvas.height * mmPerPx;
    const pages = Math.max(1, Math.ceil(totalMm / pageH));

    // Slice canvas into page-height chunks and drop each into a PDF page.
    const pageHPx = Math.floor(pageH / mmPerPx);
    const ctx2 = canvas.getContext("2d");
    for (let p = 0; p < pages; p++) {
      const sliceHeight = Math.min(pageHPx, canvas.height - p * pageHPx);
      if (sliceHeight <= 0) break;
      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeight;
      const pageCtx = pageCanvas.getContext("2d");
      if (!pageCtx || !ctx2) throw new Error("canvas 2d context unavailable");
      pageCtx.fillStyle = "#ffffff";
      pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      pageCtx.drawImage(
        canvas,
        0, p * pageHPx, canvas.width, sliceHeight,
        0, 0, canvas.width, sliceHeight,
      );
      report("encoding", { page: p + 1, total: pages });
      // Quality 0.6 — smaller files, faster encode, still readable at
      // phone/A4 printing. Scale 1.25 compensates for any softness.
      const img = pageCanvas.toDataURL("image/jpeg", 0.6);
      if (p > 0) pdf.addPage();
      pdf.addImage(img, "JPEG", 0, 0, pageW, sliceHeight * mmPerPx, undefined, "FAST");
    }
    report("done");

    // 6. Serialize.
    const blob = pdf.output("blob");
    const dataUrl = pdf.output("datauristring");
    const file = new File([blob], filename, { type: "application/pdf" });
    return { blob, file, dataUrl, pages, bytes: blob.size };
  } finally {
    // 7. Cleanup — always drop the iframe, even on error.
    iframe.remove();
  }
}

/** Trigger a browser download of the PDF file. */
export function downloadPdf(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke after a tick so the download starts.
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
