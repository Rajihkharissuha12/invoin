import { z } from "zod";

export const MIN_PASSWORD = 10;

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email wajib diisi.")
  .email("Format email belum benar.")
  .max(254, "Email terlalu panjang.");

export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD, `Minimal ${MIN_PASSWORD} karakter.`)
  .max(72, "Maksimal 72 karakter.");

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Minimal 2 karakter.")
  .max(60, "Maksimal 60 karakter.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export const registerSchema = z
  .object({
    displayName: displayNameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Kata sandi tidak sama.",
    path: ["confirmPassword"],
  });

export const resendSchema = z.object({
  email: emailSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ResendInput = z.infer<typeof resendSchema>;
