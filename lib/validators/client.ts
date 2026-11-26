import { z } from "zod";

export const createClientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama klien wajib diisi.")
    .max(200, "Nama maksimal 200 karakter."),
  whatsapp: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{8,15}$/, "Nomor WhatsApp belum benar."),
  notes: z
    .string()
    .trim()
    .max(2000, "Catatan maksimal 2000 karakter.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
