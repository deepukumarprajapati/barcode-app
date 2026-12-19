import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "LabelForge - GS1 barcode and label software", template: "%s | LabelForge" },
  description:
    "Generate GS1 barcodes, manage GTINs, print compliant product labels and verify products with GS1 Digital Link QR codes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <Suspense fallback={<div className="flex flex-1 items-center justify-center text-sm text-slate-400">Loading...</div>}>
          {children}
        </Suspense>
      </body>
    </html>
  );
}
