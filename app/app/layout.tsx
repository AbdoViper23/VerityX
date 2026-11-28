import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono, Instrument_Serif } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { MotionProvider } from "@/components/motion";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f2e9",
};

// UI sans: warm, slightly humanist grotesk.
const ui = Hanken_Grotesk({
  variable: "--font-ui",
  subsets: ["latin"],
});

// Display serif for headlines — banknote / editorial voice.
const serif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

// Mono for amounts, addresses and engraved labels.
const mono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "VerityX — protected checkout",
  description: "Escrow payment links for WhatsApp and Instagram sellers, settled on Solana.",
  appleWebApp: { title: "VerityX" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${ui.variable} ${serif.variable} ${mono.variable} h-full antialiased`}>
      <body className="relative flex min-h-full flex-col bg-background">
        <div aria-hidden className="bg-grain pointer-events-none fixed inset-0 -z-10 opacity-[0.35]" />
        <MotionProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
        </MotionProvider>
        <Toaster position="top-center" richColors theme="light" />
      </body>
    </html>
  );
}
