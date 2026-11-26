/**
 * Validate a `next` redirect target is an internal path: must start with "/" and
 * NOT "//" (which would redirect to another host) and must not be a full URL.
 * Returns the fallback when invalid.
 */
export function safeNext(input: string | null | undefined, fallback = "/dashboard"): string {
  if (!input || typeof input !== "string") return fallback;
  if (!input.startsWith("/")) return fallback;
  if (input.startsWith("//")) return fallback;
  if (input.startsWith("/\\")) return fallback;
  try {
    // If a URL parser accepts it as absolute, reject.
    const u = new URL(input, "http://x.invalid");
    if (u.origin !== "http://x.invalid") return fallback;
  } catch {
    return fallback;
  }
  return input;
}
