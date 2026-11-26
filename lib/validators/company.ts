import { z } from "zod";

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} maksimal ${max} karakter.`)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

export const companyProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama bisnis wajib diisi.")
    .max(200, "Nama bisnis maksimal 200 karakter."),
  address: optionalText(2000, "Alamat"),
  npwp: optionalText(50, "NPWP"),
  bank_name: z
    .string()
    .trim()
    .max(50, "Nama bank maksimal 50 karakter.")
    .optional()
    .transform((v) => v ?? ""),
  bank_number: z
    .string()
    .trim()
    .max(50, "Nomor rekening maksimal 50 karakter.")
    .optional()
    .transform((v) => v ?? ""),
  bank_holder: z
    .string()
    .trim()
    .max(100, "Nama pemilik maksimal 100 karakter.")
    .optional()
    .transform((v) => v ?? ""),
  invoice_prefix: z
    .string()
    .trim()
    .max(50, "Prefix maksimal 50 karakter.")
    .optional()
    .transform((v) => v ?? ""),
  wa_template: optionalText(2000, "Template WhatsApp"),
});

export type CompanyProfileInput = z.infer<typeof companyProfileSchema>;

export type BankParts = {
  bank: string;
  number: string;
  holder: string;
};

export function formatBankAccount(parts: BankParts): string | null {
  const bank = parts.bank.trim();
  const number = parts.number.trim();
  const holder = parts.holder.trim();
  if (!bank && !number && !holder) return null;
  const left = [bank, number].filter(Boolean).join(" ");
  if (!holder) return left || null;
  return left ? `${left} a.n. ${holder}` : `a.n. ${holder}`;
}

// Parses stored strings like "BCA 123-456-7890 a.n. Nama Pemilik".
// Legacy or free-form strings that don't match the pattern go into `bank`.
export function parseBankAccount(raw: string | null | undefined): BankParts {
  const empty: BankParts = { bank: "", number: "", holder: "" };
  if (!raw) return empty;
  const s = raw.trim();
  if (!s) return empty;

  const holderMatch = s.match(/^(.*?)\s+a\.n\.?\s*(.+)$/i);
  const left = holderMatch ? holderMatch[1].trim() : s;
  const holder = holderMatch ? holderMatch[2].trim() : "";

  // From the left side, split "BANK NUMBER" where number is the trailing chunk
  // whose characters are digits plus the usual separators ( .-/  ).
  const numMatch = left.match(/^(.*?)\s+([\d][\d\s./-]*)$/);
  if (numMatch) {
    return {
      bank: numMatch[1].trim(),
      number: numMatch[2].trim(),
      holder,
    };
  }
  return { bank: left, number: "", holder };
}
