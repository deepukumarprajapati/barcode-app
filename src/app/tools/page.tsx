import type { Metadata } from "next";
import Link from "next/link";
import { Barcode, FileSpreadsheet, QrCode, ScanLine } from "lucide-react";
import { FreeToolsHashRedirect } from "@/components/free-tools-hash-redirect";

export const metadata: Metadata = {
  title: "Free barcode tools",
  description:
    "Free tools to check a barcode, make barcodes, and create a QR for a link, WhatsApp, or UPI. No account needed.",
  alternates: { canonical: "/tools" },
};

const tools = [
  {
    href: "/tools/check",
    icon: ScanLine,
    title: "Check a barcode",
    body: "Type or scan a number to see the barcode type, whether the check digit is valid, and the completed code.",
  },
  {
    href: "/tools/generate",
    icon: Barcode,
    title: "Make barcodes",
    body: "Enter one barcode or many, choose type, size, print size, copies, and the first label, then preview, print, or download a PDF.",
  },
  {
    href: "/tools/qr",
    icon: QrCode,
    title: "Make a QR code",
    body: "Create a QR for a website link, WhatsApp number, UPI ID, or plain text, then download a PNG or PDF.",
  },
  {
    href: "/tools/sheet",
    icon: FileSpreadsheet,
    title: "CSV barcode sheet",
    body: "Upload a CSV of barcode numbers and download one printable PDF sheet.",
  },
];

export default function ToolsPage() {
  return (
    <div>
      <FreeToolsHashRedirect />
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Free tools</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Free barcode tools</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          No account needed. Open one tool at a time to check a barcode, make barcodes, create a QR code, or print a CSV sheet.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {tools.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <tool.icon className="h-6 w-6 text-indigo-600" aria-hidden />
            <h2 className="mt-4 text-lg font-semibold text-slate-900">{tool.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{tool.body}</p>
            <p className="mt-4 text-sm font-medium text-indigo-600">Open tool</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
