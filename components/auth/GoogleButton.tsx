"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  label?: string;
  next?: string;
};

export default function GoogleButton({
  label = "Masuk dengan Google",
  next,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      // Build callback URL only from current origin (never from untrusted input).
      const callback = new URL("/auth/callback", window.location.origin);
      if (next) callback.searchParams.set("next", next);
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callback.toString(),
          queryParams: { access_type: "offline", prompt: "consent" },
        },
      });
      if (signInError) {
        setError("Tidak bisa menghubungi Google saat ini. Coba lagi.");
        setLoading(false);
      }
    } catch {
      setError("Tidak bisa menghubungi Google saat ini. Coba lagi.");
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        aria-busy={loading || undefined}
        className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-md border border-line-strong bg-paper text-[14.5px] font-medium text-ink transition-colors duration-200 hover:border-ink hover:bg-paper-2 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
        ) : (
          <GoogleGlyph />
        )}
        {label}
      </button>
      {error && (
        <p role="alert" className="text-[12.5px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 48 48"
      aria-hidden
      className="shrink-0"
    >
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.9 32.3 29.5 35 24 35c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.7 1.1 7.8 3l5.7-5.7C33.9 5 29.2 3 24 3 12.4 3 3 12.4 3 24s9.4 21 21 21 21-9.4 21-21c0-1.2-.1-2.4-.4-3.5Z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.7 1.1 7.8 3l5.7-5.7C33.9 5 29.2 3 24 3 16.3 3 9.6 7.4 6.3 14.7Z"
      />
      <path
        fill="#4CAF50"
        d="M24 45c5.1 0 9.7-1.9 13.1-5.1l-6-5c-2 1.4-4.4 2.1-7.1 2.1-5.4 0-10-3.6-11.6-8.5l-6.5 5C9.4 40.6 16.1 45 24 45Z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.2 5.6l.0.0 6 5c-.4.4 6.9-5 6.9-14.6 0-1.2-.1-2.4-.4-3.5Z"
      />
    </svg>
  );
}
