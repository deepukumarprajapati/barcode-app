import Link from "next/link";
import { Globe, Package, Tag } from "lucide-react";
import { Logo } from "@/components/logo";
import { PublicBarcodeSearch } from "@/components/public-barcode-search";
import { Badge, buttonClass } from "@/components/ui";
import type { PublicCatalogProduct } from "@/lib/public-barcode-catalog";

export function CatalogSummary({
  gtin,
  catalog,
}: {
  gtin: string;
  catalog: PublicCatalogProduct;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f6f7fb]">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_65%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[380px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-200/50 via-violet-200/40 to-sky-200/50 blur-3xl" />

      <header className="relative mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <Link href="/summary" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-slate-900">
            New lookup
          </Link>
          <Link href="/" className={buttonClass("secondary", "hidden sm:inline-flex")}>
            For brands
          </Link>
        </div>
      </header>

      <main className="relative mx-auto max-w-5xl px-4 pb-20 pt-4 sm:px-6">
        <div className="mb-6">
          <PublicBarcodeSearch key={gtin} initialCode={gtin} showBatch={false} />
        </div>

        <section className="rounded-3xl border border-amber-200/80 bg-gradient-to-r from-amber-50 via-white to-amber-50/40 p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm shadow-amber-500/30">
              <Globe className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-amber-950">Found in a public catalog</h1>
                <Badge tone="amber">Not registered on LabelForge</Badge>
              </div>
              <p className="mt-1 text-sm text-amber-800">
                This barcode is not registered in LabelForge. The details below come from {catalog.sourceName}, a public product catalog.
              </p>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm lg:col-span-2">
            <div className="border-b border-slate-100 p-6 sm:p-8">
              {catalog.imageUrl && (
                <div className="mb-6 flex items-center justify-center rounded-2xl bg-slate-50 p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={catalog.imageUrl} alt={catalog.name} className="max-h-64 w-full rounded-xl object-contain" />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {catalog.category && <Badge tone="indigo">{catalog.category}</Badge>}
                {catalog.brand && <Badge tone="slate">{catalog.brand}</Badge>}
              </div>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{catalog.name}</h2>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                  <p className="text-xs font-medium text-slate-500">Barcode</p>
                  <p className="mt-1 font-mono text-xl font-bold tracking-tight text-slate-900">{catalog.gtin}</p>
                </div>
                {catalog.quantity && (
                  <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                    <p className="text-xs font-medium text-slate-500">Quantity</p>
                    <p className="mt-1 text-xl font-bold tracking-tight text-slate-900">{catalog.quantity}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <h3 className="font-semibold text-slate-900">Product details</h3>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {catalog.brand && (
                  <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                    <Tag className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                    <div>
                      <dt className="text-xs text-slate-500">Brand</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-900">{catalog.brand}</dd>
                    </div>
                  </div>
                )}
                {catalog.countries && (
                  <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                    <div>
                      <dt className="text-xs text-slate-500">Sold in</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-900">{catalog.countries}</dd>
                    </div>
                  </div>
                )}
                {catalog.labels && (
                  <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5 sm:col-span-2">
                    <Package className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                    <div>
                      <dt className="text-xs text-slate-500">Labels</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-900">{catalog.labels}</dd>
                    </div>
                  </div>
                )}
                {catalog.ingredients && (
                  <div className="rounded-2xl bg-slate-50/70 p-3.5 sm:col-span-2">
                    <dt className="text-xs text-slate-500">Ingredients</dt>
                    <dd className="mt-0.5 text-sm leading-relaxed text-slate-900">{catalog.ingredients}</dd>
                  </div>
                )}
              </dl>
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Source</p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                These details are published by {catalog.sourceName}. They are not an authenticity check for this pack.
              </p>
              <a
                href={catalog.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex text-sm font-medium text-indigo-600 hover:underline"
              >
                View on {catalog.sourceName}
              </a>
            </section>

            <section className="rounded-3xl bg-slate-950 p-6 text-white shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">For brands</p>
              <h3 className="mt-2 text-base font-semibold">Register this product on LabelForge</h3>
              <p className="mt-2 text-sm text-slate-400">
                Brands can print their own labels and let customers verify MRP, batch, and expiry.
              </p>
              <Link href="/signup" className={buttonClass("primary", "mt-4 w-full")}>
                Create free account
              </Link>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
