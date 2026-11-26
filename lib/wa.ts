/**
 * WhatsApp message helpers. Pure functions — safe for client and server.
 */

/** Substitute {nama_client}, {no_invoice}, {total}, {jatuh_tempo} placeholders. */
export function fillWaTemplate(
  template: string,
  vars: {
    nama_client: string;
    no_invoice: string;
    total: string;
    jatuh_tempo: string;
  },
): string {
  return template
    .replace(/\{nama_client\}/g, vars.nama_client)
    .replace(/\{no_invoice\}/g, vars.no_invoice)
    .replace(/\{total\}/g, vars.total)
    .replace(/\{jatuh_tempo\}/g, vars.jatuh_tempo);
}

export const DEFAULT_WA_TEMPLATE =
  "Halo {nama_client}, ini invoice {no_invoice} untuk pesanan kamu. Total {total}, jatuh tempo {jatuh_tempo}. Terima kasih!";

/**
 * Sanitize a string for use as a filename. Keeps a-z, 0-9, hyphen; collapses
 * everything else into a single hyphen. No file extension appended here.
 */
export function sanitizeFilename(raw: string, maxLen = 60): string {
  const cleaned = raw
    .normalize("NFKD")
    .replace(/[^\w\s.-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  const sliced = cleaned.slice(0, maxLen);
  return sliced || "invoice";
}

export function invoicePdfFilename(number: string | null, clientName: string): string {
  const num = sanitizeFilename(number ?? "draft", 20);
  const cli = sanitizeFilename(clientName, 30);
  return `Invoice-${num}-${cli}.pdf`;
}

/** Build a wa.me URL for the non-share fallback. Never includes the file. */
export function waMeUrl(whatsapp: string, message: string): string | null {
  const digits = (whatsapp ?? "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  // Indonesian: 08xx → 628xx
  const normalized = digits.startsWith("0") ? "62" + digits.slice(1) : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
