import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { SwUpdateBanner } from "@/components/offline/SwUpdateBanner";
import { THEME_INIT_SCRIPT, ThemeProvider } from "@/components/ui/ThemeProvider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  preload: true,
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "CreditSetu Lite — Cash-Flow Readiness & Credit Explainer",
  description:
    "Voice-first multilingual Credit Score Builder & Explainer for first-time borrowers.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0B2A5B" },
    { media: "(prefers-color-scheme: dark)", color: "#091326" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-brand-cream text-brand-ink antialiased">
        <ThemeProvider>
          <AuthProvider>
            {children}
            <SwUpdateBanner />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
