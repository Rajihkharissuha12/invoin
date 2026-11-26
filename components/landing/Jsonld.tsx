import { faqs } from "@/lib/content/faqs";

const SITE_URL = "https://invoin.app";

// Structured data for the landing page. Rendered as a server component so the
// JSON-LD is in the initial HTML — Google and AI crawlers (Gemini, ChatGPT,
// Perplexity) read JSON-LD directly rather than executing JS to find it.
export default function LandingJsonld() {
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Invoin",
    url: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
    sameAs: ["https://instagram.com/aisolusimuda"],
    description:
      "Invoin adalah aplikasi web pembuat invoice untuk freelancer dan UMKM di Indonesia, dengan pengiriman PDF langsung lewat WhatsApp.",
    areaServed: { "@type": "Country", name: "Indonesia" },
  };

  const softwareApp = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Invoin",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Invoicing",
    operatingSystem: "Web, Android, iOS",
    url: SITE_URL,
    description:
      "Buat invoice profesional dalam 60 detik dan kirim PDF plus pesan ke WhatsApp klien tanpa pindah aplikasi. Dibuat untuk freelancer dan UMKM di Indonesia.",
    inLanguage: "id-ID",
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "IDR",
      availability: "https://schema.org/InStock",
    },
    featureList: [
      "Pembuatan invoice PDF dalam Bahasa Indonesia",
      "Template invoice siap pakai",
      "Pengiriman invoice via WhatsApp",
      "Daftar klien dan profil bisnis tersimpan",
      "Tanda lunas dan riwayat invoice",
      "Dapat dipasang di layar utama Android dan iPhone",
    ],
    publisher: { "@type": "Organization", name: "Invoin", url: SITE_URL },
  };

  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const webSite = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    url: SITE_URL,
    name: "Invoin",
    inLanguage: "id-ID",
    publisher: { "@type": "Organization", name: "Invoin", url: SITE_URL },
  };

  const blocks = [organization, webSite, softwareApp, faqPage];

  return (
    <>
      {blocks.map((data, i) => (
        <script
          key={i}
          type="application/ld+json"
          // JSON.stringify output is safe inside a <script type="application/ld+json"> block;
          // Next.js escapes `<` to prevent script injection via content.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
        />
      ))}
    </>
  );
}
