import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { Analytics } from "@/components/analytics/Analytics";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/config";

import "./globals.css";

const displayFont = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const sansFont = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  // Lets relative addresses (such as canonical links) become full URLs.
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: { default: `${SITE_NAME} | ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description:
    "Shop unstitched, pret and luxury pret Pakistani clothing for women. Free delivery across Pakistan.",
  // How a link looks when someone shares it (WhatsApp, Facebook, search results). The image itself
  // comes from opengraph-image.png in this folder.
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_PK", title: `${SITE_NAME} | ${SITE_TAGLINE}` },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#faf6ee",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${displayFont.variable} ${sansFont.variable}`}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
