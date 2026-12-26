import Link from "next/link";
import { SearchX } from "lucide-react";
import { Logo } from "@/components/logo";
import { PublicBarcodeSearch } from "@/components/public-barcode-search";

export default function SummaryNotFound() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f6f7fb]">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      <header className="relative mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <Logo />
        <Link href="/summary" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-slate-900">
          Product lookup
        </Link>
      </header>
      <main className="relative mx-auto flex max-w-xl flex-col px-6 pb-20 pt-14">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <SearchX className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-xl font-bold text-slate-900">Product not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            We could not find this barcode in LabelForge or in the public product catalogs. Check the number or scan another barcode below.
          </p>
        </div>
        <div className="mt-6">
          <PublicBarcodeSearch />
        </div>
      </main>
    </div>
  );
}
