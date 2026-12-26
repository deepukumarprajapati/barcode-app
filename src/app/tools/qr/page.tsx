import type { Metadata } from "next";
import { FreeQrTool } from "@/components/free-qr-tool";

export const metadata: Metadata = {
  title: "Make a QR code",
  description: "Make a QR code for a website link, WhatsApp number, UPI ID, or plain text. Preview it, then download a PNG or PDF. Free, no account needed.",
  alternates: { canonical: "/tools/qr" },
};

export default function QrCodePage() {
  return (
    <div>
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Free tools</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Make a QR code</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Create a QR for a website link, WhatsApp number, UPI ID, or plain text. Preview updates on the right, then download a PNG or PDF.
        </p>
      </div>
      <div className="mt-8">
        <FreeQrTool />
      </div>
    </div>
  );
}
