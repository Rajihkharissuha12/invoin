import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import ServiceWorkerRegistrar from "@/components/app/ServiceWorkerRegistrar";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const siteUrl = "https://invoin.app";
const title = "Invoin — invoice selesai dalam 60 detik, kirim lewat WhatsApp";
const description =
  "Buat invoice profesional dan kirim PDF plus pesan ke WhatsApp klien lewat share HP. Untuk freelancer dan UMKM Indonesia.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: title,
    template: "%s — Invoin",
  },
  description,
  applicationName: "Invoin",
  keywords: [
    "invoice",
    "aplikasi invoice",
    "invoice WhatsApp",
    "nota digital",
    "tagihan online",
    "invoice freelancer",
    "invoice UMKM",
    "buat invoice gratis",
    "invoice PDF Indonesia",
    "Invoin",
  ],
  authors: [{ name: "Invoin", url: siteUrl }],
  creator: "Invoin",
  publisher: "Invoin",
  category: "business",
  manifest: "/manifest.webmanifest",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  // iOS Safari — "Tambah ke Layar Utama" akan buka fullscreen tanpa bar Safari.
  appleWebApp: {
    capable: true,
    title: "Invoin",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    // Microsoft tile color
    "msapplication-TileColor": "#0b0d10",
    // Android/Chrome yang lama
    "mobile-web-app-capable": "yes",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: siteUrl,
    siteName: "Invoin",
    title,
    description,
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "Invoin — invoice WhatsApp untuk freelancer dan UMKM",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/icon-512.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0D10" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-paper text-ink font-sans">
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
