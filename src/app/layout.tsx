import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SHARAN KATHA BOOK | Power Loom Saree Production Management",
    template: "%s | SHARAN KATHA BOOK",
  },
  description:
    "Power Loom Saree Production Management System — Weave • Manage • Grow.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SHARAN KATHA",
  },
  icons: {
    icon: "/brand/sharan-katha-logo.png",
    apple: "/brand/sharan-katha-logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#5C0A14",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-ivory-100 text-charcoal-900 selection:bg-gold-200 selection:text-maroon-900">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
