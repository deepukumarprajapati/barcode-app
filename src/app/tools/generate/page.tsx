import type { Metadata } from "next";
import { FreeBarcodeTool } from "@/components/free-barcode-tool";

export const metadata: Metadata = {
  title: "Make barcodes",
  description:
    "Generate barcodes with one type, size, print size, copies, and start label. Preview product details, then print or download one PDF. Free, no account needed.",
  alternates: { canonical: "/tools/generate" },
};

export default function GenerateBarcodesPage() {
  return (
    <div>
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Free tools</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Make barcodes</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Enter one barcode or many. Choose one type, barcode size, and print size for all of them, then fill the product details and watch the preview update on the right.
        </p>
      </div>
      <div className="mt-8">
        <FreeBarcodeTool />
      </div>
    </div>
  );
}
