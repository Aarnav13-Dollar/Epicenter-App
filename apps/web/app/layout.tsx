import type { Metadata } from "next";
import localFont from "next/font/local";
import { TransitionWake } from "@/components/shared/transition-wake";
import "./globals.css";

// Satoshi, the single Epicenter typeface, served from here and preloaded: no
// third-party request, no flash of another font. 600 uses the 700 file, as before.
const satoshi = localFont({
  variable: "--font-satoshi", display: "block", fallback: ["Helvetica Neue", "Arial", "sans-serif"],
  src: [
    { path: "./fonts/Satoshi-400.woff2", weight: "400" },
    { path: "./fonts/Satoshi-500.woff2", weight: "500" },
    { path: "./fonts/Satoshi-700.woff2", weight: "700" },
  ],
});

export const metadata: Metadata = {
  title: "Epicenter Education",
  description: "College-counselling platform for the Epicenter pilot school.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={satoshi.variable}>
      <body>
        {children}
        <TransitionWake />
      </body>
    </html>
  );
}
