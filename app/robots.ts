import type { MetadataRoute } from "next";

const SITE_URL = "https://invoin.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register"],
        disallow: [
          "/dashboard",
          "/invoices",
          "/clients",
          "/account",
          "/plans",
          "/help",
          "/auth/",
          "/verify-email",
          "/api/",
        ],
      },
      // Explicit allowlist for known AI crawlers so Invoin shows up in
      // generative answers (Gemini, ChatGPT, Perplexity, Claude).
      // Google's AI (Gemini) uses the standard Googlebot signal.
      { userAgent: "Googlebot", allow: "/" },
      { userAgent: "Google-Extended", allow: "/" },
      { userAgent: "GPTBot", allow: "/" },
      { userAgent: "OAI-SearchBot", allow: "/" },
      { userAgent: "PerplexityBot", allow: "/" },
      { userAgent: "ClaudeBot", allow: "/" },
      { userAgent: "anthropic-ai", allow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
