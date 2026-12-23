import type { Metadata, Viewport } from "next";
import { Caveat, Cormorant_Garamond, DM_Sans, Fredoka } from "next/font/google";
import "./globals.css";

const display = Fredoka({ variable: "--font-fredoka", subsets: ["latin", "latin-ext"] });
// Only for reading long texts in the printed book.
const serif = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin", "latin-ext"], weight: ["500", "600"], style: ["normal", "italic"], preload: false });
const sans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin", "latin-ext"] });
const hand = Caveat({ variable: "--font-hand-face", subsets: ["latin", "latin-ext"] });

// Shown when the address is pasted into WhatsApp and the like. Guests read either language.
const preview = "Un livre de souvenirs pour mes 30 ans, écrit par vous. A 30th-birthday book, written by you.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  openGraph: {
    type: "website", siteName: "The People Who Made Me", title: "The People Who Made Me", description: preview,
    images: [{ url: "/preview.jpg", width: 1200, height: 630, alt: "30 ans" }],
  },
  twitter: { card: "summary_large_image" },
  title: "The People Who Made Me",
  description: "A collection of memories, stories & little pieces of life.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { title: "30 ans", capable: false },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${serif.variable} ${sans.variable} ${hand.variable}`}>
      <body><div className="garland print:hidden" aria-hidden="true" />{children}</body>
    </html>
  );
}
