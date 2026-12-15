import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/pwa-register";
import { Toaster } from "@/components/toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "Agenda Dr. Krause",
  title: {
    default: "Agenda Odontológica – Dr. Mario Krause",
    template: "%s | Dr. Mario Krause",
  },
  description:
    "Solicitá tu turno odontológico online con el Dr. Mario Krause en Jardín América, Misiones. Agenda simple, rápida y segura.",
  manifest: "/manifest.webmanifest",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Agenda Dr. Mario Krause",
    title: "Agenda Odontológica – Dr. Mario Krause",
    description:
      "Solicitá tu turno odontológico online con el Dr. Mario Krause en Jardín América, Misiones. Agenda simple, rápida y segura.",
    images: [
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: "Agenda Dr. Mario Krause",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Agenda Odontológica – Dr. Mario Krause",
    description:
      "Solicitá tu turno odontológico online con el Dr. Mario Krause en Jardín América, Misiones.",
    images: ["/icons/icon-512.png"],
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Agenda Dr. Krause",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#1d61d8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-dvh bg-canvas text-slate-800">
        <PwaRegister />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
