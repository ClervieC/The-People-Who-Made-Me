import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans, La_Belle_Aurore } from "next/font/google";
import "./globals.css";

const serif = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin", "latin-ext"], weight: ["500", "600"], style: ["normal", "italic"] });
const sans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin", "latin-ext"] });
const hand = La_Belle_Aurore({ variable: "--font-hand-face", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "The People Who Made Me",
  description: "A collection of memories, stories & little pieces of life.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#ede2d0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${hand.variable}`}>
      <body>{children}</body>
    </html>
  );
}
