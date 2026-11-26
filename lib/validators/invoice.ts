import { z } from "zod";

export const MAX_INVOICE_TOTAL = 1_000_000_000_000; // Rp 1T
export const MAX_ITEMS = 50;

export const invoiceItemSchema = z.object({
  name: z.string().trim().min(1, "Nama item wajib diisi.").max(200),
  platform: z.enum(["instagram", "tiktok", "youtube", "lainnya"]).nullable().optional(),
  quantity: z
    .number()
    .positive("Jumlah harus > 0.")
    .finite(),
  unit_price: z
    .number()
    .int("Harga harus Rupiah bulat.")
    .nonnegative("Harga tidak boleh negatif."),
  discount_value: z
    .number()
    .int()
    .nonnegative()
    .default(0),
});

export const invoiceSavePayloadSchema = z
  .object({
    client_id: z.string().uuid().optional(),
    company_id: z.string().uuid().optional(),
    issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    due_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
    number: z.string().trim().min(1).max(100).nullable().optional(),
    tax_enabled: z.boolean().default(false),
    tax_rate: z.number().min(0).max(100).default(0),
    discount_type: z.enum(["percent", "amount"]).nullable().optional(),
    discount_value: z.number().int().nonnegative().default(0),
    dp_percent: z.number().min(0).max(100).default(0),
    notes: z.string().max(2000).nullable().optional(),
    payment_terms: z.string().max(2000).nullable().optional(),
    template_version_id: z.string().uuid().optional(),
    layout_config: z.record(z.string(), z.unknown()).optional(),
    items: z.array(invoiceItemSchema).max(MAX_ITEMS).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.due_date && v.due_date < v.issue_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["due_date"],
        message: "Jatuh tempo tidak boleh sebelum tanggal terbit.",
      });
    }
    if (v.items && v.items.length > 0) {
      const subtotal = v.items.reduce(
        (s, it) => s + Math.max(0, it.quantity * it.unit_price - (it.discount_value ?? 0)),
        0,
      );
      if (subtotal > MAX_INVOICE_TOTAL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["items"],
          message: "Total melebihi batas wajar (Rp1 triliun).",
        });
      }
    }
  });

export type InvoiceSavePayload = z.infer<typeof invoiceSavePayloadSchema>;

export const addClientSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(200),
  whatsapp: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{8,15}$/, "Nomor WhatsApp belum benar."),
});
export type AddClientInput = z.infer<typeof addClientSchema>;
