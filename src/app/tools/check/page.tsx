import type { Metadata } from "next";
import { FreeBarcodeChecker } from "@/components/free-barcode-checker";

export const metadata: Metadata = {
  title: "Check a barcode",
  description: "Type or scan a barcode number to see the type, check digit, and completed code. Free, no account needed.",
  alternates: { canonical: "/tools/check" },
};

export default function CheckBarcodePage() {
  return (
    <div>
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Free tools</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Check a barcode</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Type or scan a number to see the barcode type, whether the check digit is valid, and the completed code.
        </p>
      </div>
      <div className="mt-8">
        <FreeBarcodeChecker />
      </div>
    </div>
  );
}
