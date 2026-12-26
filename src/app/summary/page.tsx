import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Keyboard, ScanLine, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { PublicBarcodeSearch } from "@/components/public-barcode-search";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = {
  title: "Product barcode lookup & verification",
  description:
    "Search any product by barcode, including LabelForge country codes such as IN00000000001, or scan with your camera to verify MRP, batch, expiry, and manufacturer details.",
  keywords: ["barcode lookup India", "GTIN search", "EAN-13 product checker", "verify product barcode", "scan barcode online"],
  alternates: { canonical: "/summary" },
};

const steps = [
  {
    icon: Keyboard,
    title: "Type the barcode",
    body: "Enter the code printed under the barcode, such as 02509876000001 or IN00000000001. Add the batch number if you want that batch.",
  },
  {
    icon: ScanLine,
    title: "Or scan with your camera",
    body: "Point your phone at the barcode or QR code on the pack. It is read automatically.",
  },
  {
    icon: BadgeCheck,
    title: "See the product details",
    body: "Name, MRP, batch, expiry and the manufacturer, with a clear genuine or not-verified result.",
  },
];

export default function SummaryIndexPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f6f7fb]">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-200/60 via-violet-200/50 to-sky-200/60 blur-3xl" />

      <header className="relative mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <Logo />
        <div className="flex items-center gap-1">
          <Link href="/tools" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-slate-900">
            Free tools
          </Link>
          <Link href="/" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-slate-900">
            For brands
          </Link>
        </div>
      </header>

      <main className="relative mx-auto max-w-2xl px-6 pb-20 pt-10 sm:pt-16">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/80 px-3 py-1 text-xs font-semibold text-emerald-700 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            Public product verification
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Check any product in{" "}
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500 bg-clip-text text-transparent">
              seconds
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-slate-600">
            Type the barcode or scan the code to see the product, its MRP, batch and expiry, and whether it is genuine. You can also enter the batch number printed on the pack. If the barcode is not registered here, we look it up in a public product catalog.
          </p>
        </div>

        <div className="mt-10">
          <PublicBarcodeSearch />
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          Accepts EAN-13, GTIN-14, LabelForge country codes such as IN00000000001, GS1 element strings such as (01)...(10)..., and Digital Link URLs. The batch field is optional.
        </p>

        <ol className="mt-14 grid gap-4 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <span className="text-xs font-semibold text-slate-400">Step {i + 1}</span>
              </div>
              <h2 className="mt-4 text-sm font-semibold text-slate-900">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-12 flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-6 text-center backdrop-blur sm:flex-row sm:justify-between sm:text-left">
          <div>
            <p className="font-semibold text-slate-900">Make your products verifiable too</p>
            <p className="mt-1 text-sm text-slate-600">Print GS1 labels and let customers check every pack.</p>
          </div>
          <Link href="/signup" className={buttonClass("secondary", "shrink-0")}>
            Create a free account
          </Link>
        </div>
      </main>
    </div>
  );
}
