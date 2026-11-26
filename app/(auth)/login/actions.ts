"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validators";
import { safeNext } from "@/lib/safe-redirect";
import { clientKey, hitRateLimit } from "@/lib/rate-limit";

export type LoginState = {
  fieldErrors?: Partial<Record<"email" | "password", string>>;
  formError?: string;
  info?: string;
};

// TODO: integrate Cloudflare Turnstile CAPTCHA (siteverify) here before calling signInWithPassword.
export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten();
    return {
      fieldErrors: {
        email: flat.fieldErrors.email?.[0],
        password: flat.fieldErrors.password?.[0],
      },
    };
  }

  // Lapisan pertama anti credential-stuffing: 10 percobaan per 5 menit per IP
  // per email. Dilengkapi oleh rate limit Supabase sendiri di sisi Auth.
  const rlKey = `login:${await clientKey()}:${parsed.data.email.toLowerCase()}`;
  const rl = hitRateLimit(rlKey, 10, 300);
  if (!rl.ok) {
    return {
      formError: `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(rl.retryAfterSec / 60)} menit.`,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // Specific case the brief asks us to surface clearly.
    if (
      error.code === "email_not_confirmed" ||
      error.message?.toLowerCase().includes("email not confirmed")
    ) {
      return {
        formError:
          "Email belum terverifikasi. Buka tautan konfirmasi di email kamu, atau kirim ulang dari halaman cek email.",
      };
    }
    // Everything else collapses to one generic message (no enumeration).
    return { formError: "Email atau kata sandi salah." };
  }

  revalidatePath("/", "layout");
  const nextParam = formData.get("next");
  redirect(safeNext(typeof nextParam === "string" ? nextParam : null));
}
