"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { registerSchema } from "@/lib/validators";
import { getAppOrigin } from "@/lib/app-url";
import { clientKey, hitRateLimit } from "@/lib/rate-limit";

export type RegisterState = {
  fieldErrors?: Partial<
    Record<"displayName" | "email" | "password" | "confirmPassword", string>
  >;
  formError?: string;
};

// TODO: integrate Cloudflare Turnstile CAPTCHA (siteverify) here before calling signUp.
export async function registerAction(
  _prev: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const parsed = registerSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten();
    return {
      fieldErrors: {
        displayName: flat.fieldErrors.displayName?.[0],
        email: flat.fieldErrors.email?.[0],
        password: flat.fieldErrors.password?.[0],
        confirmPassword: flat.fieldErrors.confirmPassword?.[0],
      },
    };
  }

  // Cegah sign-up spam dari satu IP: 5 kali per jam.
  const rl = hitRateLimit(`register:${await clientKey()}`, 5, 3600);
  if (!rl.ok) {
    return {
      formError: `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(rl.retryAfterSec / 60)} menit.`,
    };
  }

  const supabase = await createClient();
  const origin = await getAppOrigin();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.displayName },
      // After clicking the default Supabase confirmation link, Supabase will redirect
      // here with a `?code=...` that /auth/callback exchanges for a session.
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  // Supabase's default behavior does not reveal whether an email is already registered.
  // We intentionally route everyone — success and "already exists" — to the same
  // "check your email" page to prevent enumeration. Only surface non-enumerating errors.
  if (error) {
    const msg = error.message?.toLowerCase() ?? "";
    if (msg.includes("rate limit") || error.code === "over_email_send_rate_limit") {
      return {
        formError:
          "Terlalu banyak percobaan. Coba lagi dalam beberapa menit.",
      };
    }
    if (msg.includes("password")) {
      return {
        fieldErrors: { password: "Kata sandi belum memenuhi syarat." },
      };
    }
    // Generic fallback: keep neutral, do not leak email existence.
  }

  redirect(`/verify-email?e=${encodeURIComponent(parsed.data.email)}`);
}
