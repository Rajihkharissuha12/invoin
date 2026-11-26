"use server";

import { createClient } from "@/lib/supabase/server";
import { resendSchema } from "@/lib/validators";
import { getAppOrigin } from "@/lib/app-url";
import { clientKey, hitRateLimit } from "@/lib/rate-limit";

export type ResendState = {
  info?: string;
  error?: string;
};

export async function resendAction(
  _prev: ResendState,
  formData: FormData,
): Promise<ResendState> {
  const parsed = resendSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return { error: "Email tidak valid." };
  }

  // Kerem resend dari satu IP: 3 kali per 10 menit. Ini memperlambat
  // skenario "attacker habiskan kuota email korban" sebelum Supabase sendiri
  // ikut nge-rate-limit.
  const rlKey = `resend:${await clientKey()}:${parsed.data.email.toLowerCase()}`;
  const rl = hitRateLimit(rlKey, 3, 600);
  if (!rl.ok) {
    return {
      error: `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(rl.retryAfterSec / 60)} menit.`,
    };
  }

  const supabase = await createClient();
  const origin = await getAppOrigin();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  // Always answer the same thing to prevent enumeration — even if the email
  // doesn't exist, we claim it was sent (Supabase does this itself on the
  // happy path; we mirror it on errors too, except for rate-limit which the
  // user needs to actually see).
  if (
    error &&
    (error.code === "over_email_send_rate_limit" ||
      error.message?.toLowerCase().includes("rate limit"))
  ) {
    return { error: "Terlalu cepat. Coba lagi beberapa menit lagi." };
  }

  return { info: "Email konfirmasi dikirim ulang. Cek kotak masuk kamu." };
}
