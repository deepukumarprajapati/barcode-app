import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { getConfig } from "@/lib/config";
import { siteUrl } from "@/lib/seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "LabelForge - GS1 barcode, label and product verification software";
const description =
  "Generate GS1 barcodes (EAN-13, GS1-128, DataMatrix, QR), manage GTINs, print compliant Indian product labels (PDF & Zebra ZPL), and verify products by barcode.";

export async function generateMetadata(): Promise<Metadata> {
  const index = getConfig().allowIndexing;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: "%s | LabelForge" },
    description,
    keywords: [
      "GS1 barcode generator India",
      "GTIN management software",
      "EAN-13 barcode generator",
      "GS1-128 label software",
      "Zebra ZPL label printing",
      "product barcode lookup India",
      "anti-counterfeit QR verification",
      "Legal Metrology label software",
    ],
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "LabelForge",
      title,
      description,
      url: siteUrl(),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    robots: {
      index,
      follow: index,
    },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <Suspense fallback={<div className="flex flex-1 items-center justify-center text-sm text-slate-400">Loading...</div>}>
          {children}
        </Suspense>
      </body>
    </html>
  );
}
