import type { Metadata } from "next";
import { FreeBarcodeSheetTool } from "@/components/free-barcode-sheet-tool";

export const metadata: Metadata = {
  title: "CSV barcode sheet",
  description: "Upload a CSV of barcode numbers and download one printable PDF sheet. Free, no account needed.",
  alternates: { canonical: "/tools/sheet" },
};

export default function CsvBarcodeSheetPage() {
  return (
    <div>
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Free tools</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">CSV barcode sheet</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Upload a spreadsheet saved as CSV, check the rows, then download one PDF of barcode labels.
        </p>
      </div>
      <div className="mt-8">
        <FreeBarcodeSheetTool />
      </div>
    </div>
  );
}
