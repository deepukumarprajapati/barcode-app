import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  Barcode,
  Building2,
  Calendar,
  FileCheck2,
  Layers,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Tag,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { PublicBarcodeSearch } from "@/components/public-barcode-search";
import { Badge, buttonClass } from "@/components/ui";
import { toDisplayGtin, toGtin14 } from "@/lib/barcode/gtin";
import { isProductLookupCode } from "@/lib/barcode/labelforge-code";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/db";
import { isCrawlerUserAgent, safeJsonLd, siteUrl } from "@/lib/seo";
import { clientIp, lookupScanPlace } from "@/lib/geo";
import { lookupPublicBarcode } from "@/lib/public-barcode-catalog";
import { CatalogSummary } from "./catalog-summary";
import { ReportForm } from "./report-form";

async function findProductByGtin(gtin: string) {
  if (!isProductLookupCode(gtin)) return null;
  const gtin14 = toGtin14(gtin);
  const displayGtin = toDisplayGtin(gtin14);
  return db.product.findFirst({
    where: { gtin: { in: [gtin, gtin.toUpperCase(), gtin14, displayGtin] } },
    orderBy: { createdAt: "asc" },
    include: {
      company: true,
      clientBrand: true,
      mrpChanges: { orderBy: { createdAt: "desc" }, take: 1 },
      batches: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
}

export async function generateMetadata({ params }: PageProps<"/summary/[gtin]">): Promise<Metadata> {
  const { gtin } = await params;
  const product = await findProductByGtin(gtin);
  if (!product) {
    const catalog = await lookupPublicBarcode(gtin);
    if (!catalog) {
      return {
        title: `Barcode ${gtin} not found`,
        robots: { index: false, follow: false },
      };
    }
    return {
      title: `${catalog.name} - Barcode ${catalog.gtin} | Public catalog`,
      description: `${catalog.name}${catalog.brand ? ` by ${catalog.brand}` : ""}. Barcode ${catalog.gtin}. Details from ${catalog.sourceName}.`,
      robots: { index: false, follow: false },
    };
  }

  const gtin14 = toGtin14(product.gtin);
  const canonical = `${siteUrl()}/summary/${gtin14}`;
  const priceText = product.mrp ? ` MRP Rs. ${product.mrp.toFixed(2)}.` : "";
  const qtyText = product.netQuantity ? ` (${product.netQuantity} ${product.unit ?? ""})`.trim() : "";
  const title = `${product.name} - Barcode ${product.gtin} | ${product.company.name}`;
  const description = `${product.name}${qtyText ? ` ${qtyText}` : ""} by ${product.company.name}. Barcode / GTIN: ${product.gtin} (${gtin14}).${priceText} Verify product details and authenticity on LabelForge.`;
  const keywords = [
    product.gtin,
    gtin14,
    product.name,
    product.brand,
    product.sku,
    product.category,
    product.company.name,
    "barcode lookup",
    "GTIN",
  ].filter((v): v is string => Boolean(v));

  return {
    title,
    description,
    keywords,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title,
      description,
      ...(product.imageUrl ? { images: [{ url: product.imageUrl, alt: product.name }] } : {}),
    },
    twitter: {
      card: product.imageUrl ? "summary_large_image" : "summary",
      title,
      description,
    },
  };
}

export default async function ProductSummaryPage({
  params,
  searchParams,
}: PageProps<"/summary/[gtin]">) {
  const { gtin } = await params;
  const { batch: batchParam, serial: serialParam } = await searchParams;
  if (!isProductLookupCode(gtin)) notFound();

  const gtin14 = toGtin14(gtin);
  const batchNo = typeof batchParam === "string" ? batchParam.trim() || undefined : undefined;
  const serial = typeof serialParam === "string" ? serialParam : undefined;

  const product = await findProductByGtin(gtin);
  if (!product) {
    const catalog = await lookupPublicBarcode(gtin);
    if (!catalog) notFound();
    return <CatalogSummary gtin={gtin} catalog={catalog} />;
  }

  const [batch, serialRecord] = await Promise.all([
    batchNo
      ? db.batch.findFirst({
          where: { productId: product.id, batchNo: { equals: batchNo, mode: "insensitive" } },
        })
      : null,
    serial ? db.barcode.findFirst({ where: { productId: product.id, serial } }) : null,
  ]);
  const previousScans = serial ? await db.scanEvent.count({ where: { productId: product.id, serial } }) : 0;

  const headerList = await headers();
  const userAgent = headerList.get("user-agent")?.slice(0, 300) ?? null;
  if (!isCrawlerUserAgent(userAgent)) {
    const place = await lookupScanPlace(clientIp(headerList));
    await db.scanEvent.create({
      data: {
        companyId: product.companyId,
        productId: product.id,
        batchId: batch?.id,
        serial: serial ?? null,
        userAgent,
        city: place.city,
        region: place.region,
        country: place.country,
      },
    });
  }

  const expired = batch?.expiry ? batch.expiry < new Date() : false;
  const batchMissing = Boolean(batchNo && !batch);
  const brand = product.clientBrand;
  const c = brand
    ? {
        ...product.company,
        name: brand.name,
        address: brand.address,
        city: brand.city,
        state: brand.state,
        pincode: null,
        phone: brand.phone,
        email: null,
        gstin: brand.gstin,
        fssaiNo: brand.fssaiNo,
      }
    : product.company;
  const previousMrp = product.mrpChanges[0]?.oldMrp;
  const verdict = product.status === "DISCONTINUED"
    ? {
        tone: "amber" as const,
        badge: "Discontinued",
        title: "Product discontinued",
        body: `${c.name} has discontinued this product. Details below are kept for packs already sold.`,
      }
    : batch?.recalled || serialRecord?.recalled
      ? {
          tone: "red" as const,
          badge: "Recalled",
          title: "This pack has been recalled",
          body: `Do not use this product. Contact ${c.name}${c.phone ? ` on ${c.phone}` : ""}.`,
        }
    : serial
    ? serialRecord
      ? previousScans >= 5
        ? {
            tone: "amber" as const,
            badge: "Caution",
            title: "Scanned many times",
            body: `This serial number has been scanned ${previousScans + 1} times. If you just bought this product, contact the manufacturer.`,
          }
        : {
            tone: "green" as const,
            badge: "Verified genuine",
            title: "Genuine product",
            body: `Serial number ${serial} is registered by ${c.name}.`,
          }
      : {
          tone: "red" as const,
          badge: "Not recognised",
          title: "Serial number not recognised",
          body: "This product may not be genuine. Contact the manufacturer before use.",
        }
    : batchMissing
      ? {
          tone: "amber" as const,
          badge: "Batch not found",
          title: "Batch not recorded",
          body: `Batch ${batchNo} is not recorded for this product. Check the batch number printed on the pack.`,
        }
    : {
        tone: "green" as const,
        badge: "Registered",
        title: "Registered product",
        body: `This product is registered by ${c.name}.`,
      };

  const verdictStyles = {
    green: {
      box: "border-emerald-200/80 bg-gradient-to-r from-emerald-50 via-white to-emerald-50/40",
      iconWrap: "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30",
      title: "text-emerald-950",
      body: "text-emerald-800",
      badge: "green" as const,
      Icon: ShieldCheck,
    },
    amber: {
      box: "border-amber-200/80 bg-gradient-to-r from-amber-50 via-white to-amber-50/40",
      iconWrap: "bg-amber-500 text-white shadow-sm shadow-amber-500/30",
      title: "text-amber-950",
      body: "text-amber-800",
      badge: "amber" as const,
      Icon: AlertTriangle,
    },
    red: {
      box: "border-red-200/80 bg-gradient-to-r from-red-50 via-white to-red-50/40",
      iconWrap: "bg-red-600 text-white shadow-sm shadow-red-600/30",
      title: "text-red-950",
      body: "text-red-800",
      badge: "red" as const,
      Icon: ShieldAlert,
    },
  }[verdict.tone];

  const VerdictIcon = verdictStyles.Icon;
  const companyInitials = c.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const canonical = `${siteUrl()}/summary/${gtin14}`;
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url: canonical,
    gtin: product.gtin,
    gtin14,
    ...(product.gtin.length === 13 ? { gtin13: product.gtin } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.category ? { category: product.category } : {}),
    ...(product.description ? { description: product.description } : {}),
    ...(product.imageUrl ? { image: [product.imageUrl] } : {}),
    brand: { "@type": "Brand", name: product.brand || c.name },
    manufacturer: { "@type": "Organization", name: c.name },
    ...(product.mrp
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: "INR",
            price: product.mrp.toFixed(2),
            availability: "https://schema.org/InStock",
            url: canonical,
          },
        }
      : {}),
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f6f7fb]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(productSchema) }} />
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
          <PublicBarcodeSearch key={`${gtin}:${batchNo ?? ""}`} initialCode={gtin} initialBatch={batchNo ?? ""} />
        </div>

        {/* Verdict banner */}
        <section className={`rounded-3xl border p-5 shadow-sm sm:p-6 ${verdictStyles.box}`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${verdictStyles.iconWrap}`}>
                <VerdictIcon className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className={`text-xl font-bold tracking-tight ${verdictStyles.title}`}>{verdict.title}</h1>
                  <Badge tone={verdictStyles.badge}>{verdict.badge}</Badge>
                </div>
                <p className={`mt-1 text-sm ${verdictStyles.body}`}>{verdict.body}</p>
              </div>
            </div>
            <div className="shrink-0 rounded-2xl bg-white/80 px-4 py-2.5 text-left ring-1 ring-slate-200/80 sm:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">GTIN / Barcode ID</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">{product.gtin}</p>
            </div>
          </div>
        </section>

        {/* Main 2-column content */}
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Left 2 columns: Product details */}
          <div className="space-y-6 lg:col-span-2">
            <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <div className="border-b border-slate-100 p-6 sm:p-8">
                {product.company.logoUrl && (
                  <div className="mb-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={product.company.logoUrl} alt="" className="h-12 w-auto object-contain" />
                  </div>
                )}
                {product.imageUrl && (
                  <div className="mb-6 flex items-center justify-center rounded-2xl bg-slate-50 p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={product.imageUrl} alt={product.name} className="max-h-64 w-full rounded-xl object-contain" />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {product.category && <Badge tone="indigo">{product.category}</Badge>}
                  {product.brand && <Badge tone="slate">{product.brand}</Badge>}
                  {expired && <Badge tone="red">Expired batch</Badge>}
                </div>

                <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{product.name}</h2>
                {product.description && <p className="mt-3 text-sm leading-relaxed text-slate-600">{product.description}</p>}
                {product.company.publicNote && <p className="mt-3 text-sm text-slate-600">{product.company.publicNote}</p>}

                {/* Key highlight metrics */}
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {product.mrp !== null && (
                    <div className="rounded-2xl bg-indigo-50/60 p-4 ring-1 ring-indigo-100">
                      <p className="text-xs font-medium text-indigo-700">MRP (incl. of all taxes)</p>
                      <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                        Rs. {product.mrp.toFixed(2)}
                      </p>
                      {previousMrp && Number(previousMrp) !== Number(product.mrp) && (
                        <p className="mt-1 text-xs text-slate-500">
                          Earlier MRP: Rs. {Number(previousMrp).toFixed(2)}
                        </p>
                      )}
                    </div>
                  )}
                  {product.netQuantity && (
                    <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                      <p className="text-xs font-medium text-slate-500">Net quantity</p>
                      <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                        {product.netQuantity} {product.unit}
                      </p>
                    </div>
                  )}
                  {product.sku && (
                    <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                      <p className="text-xs font-medium text-slate-500">SKU</p>
                      <p className="mt-1 truncate font-mono text-lg font-semibold text-slate-900">{product.sku}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Detailed specifications */}
              <div className="p-6 sm:p-8">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Product specifications</h3>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                    <Barcode className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                    <div>
                      <dt className="text-xs text-slate-500">GTIN / Barcode ID</dt>
                      <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900">{product.gtin}</dd>
                    </div>
                  </div>

                  {product.category && (
                    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                      <Tag className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                      <div>
                        <dt className="text-xs text-slate-500">Category</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-slate-900">{product.category}</dd>
                      </div>
                    </div>
                  )}

                  {product.hsnCode && (
                    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                      <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                      <div>
                        <dt className="text-xs text-slate-500">HSN code</dt>
                        <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900">{product.hsnCode}</dd>
                      </div>
                    </div>
                  )}

                  {product.countryOfOrigin && (
                    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                      <div>
                        <dt className="text-xs text-slate-500">Country of origin</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-slate-900">{product.countryOfOrigin}</dd>
                      </div>
                    </div>
                  )}

                  {product.ingredients && (
                    <div className="sm:col-span-2 rounded-2xl bg-slate-50/70 p-3.5">
                      <dt className="text-xs text-slate-500">Ingredients</dt>
                      <dd className="mt-0.5 text-sm text-slate-900">{product.ingredients}</dd>
                    </div>
                  )}
                  {product.allergens && (
                    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                      <div>
                        <dt className="text-xs text-slate-500">Allergens</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-slate-900">{product.allergens}</dd>
                      </div>
                    </div>
                  )}
                  {product.nutrition && (
                    <div className="sm:col-span-2 rounded-2xl bg-slate-50/70 p-3.5">
                      <dt className="text-xs text-slate-500">Nutrition</dt>
                      <dd className="mt-0.5 text-sm text-slate-900">{product.nutrition}</dd>
                    </div>
                  )}
                  {product.storageInstructions && (
                    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                      <div>
                        <dt className="text-xs text-slate-500">Storage</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-slate-900">{product.storageInstructions}</dd>
                      </div>
                    </div>
                  )}

                  {product.foodMark && (
                    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                      <Package className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                      <div>
                        <dt className="text-xs text-slate-500">Food mark</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                          {product.foodMark === "VEG" ? "Veg" : product.foodMark === "EGG" ? "Contains egg" : "Non-veg"}
                        </dd>
                      </div>
                    </div>
                  )}

                  {batch && (
                    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                      <Layers className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                      <div>
                        <dt className="text-xs text-slate-500">Batch number</dt>
                        <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900">{batch.batchNo}</dd>
                      </div>
                    </div>
                  )}

                  {batch?.mfgDate && (
                    <div className="flex items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5">
                      <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />
                      <div>
                        <dt className="text-xs text-slate-500">Manufactured</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                          {batch.mfgDate.toLocaleDateString("en-IN")}
                        </dd>
                      </div>
                    </div>
                  )}

                  {batch?.expiry && (
                    <div className={`flex items-start gap-3 rounded-2xl p-3.5 ${expired ? "bg-red-50" : "bg-slate-50/70"}`}>
                      <Calendar className={`mt-0.5 h-4 w-4 shrink-0 ${expired ? "text-red-500" : "text-indigo-500"}`} aria-hidden />
                      <div>
                        <dt className="text-xs text-slate-500">Expiry date</dt>
                        <dd className={`mt-0.5 text-sm font-semibold ${expired ? "text-red-700" : "text-slate-900"}`}>
                          {batch.expiry.toLocaleDateString("en-IN")}
                          {expired && " (expired)"}
                        </dd>
                      </div>
                    </div>
                  )}
                </dl>
              </div>
            </section>

            {!batch && product.batches.length > 0 && (
              <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-indigo-600" aria-hidden />
                  <h3 className="font-semibold text-slate-900">Recent batches</h3>
                </div>
                <ul className="mt-4 divide-y divide-slate-100">
                  {product.batches.map((b) => {
                    const isExp = b.expiry ? b.expiry < new Date() : false;
                    return (
                      <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                        <Link
                          href={`/summary/${gtin14}?batch=${encodeURIComponent(b.batchNo)}`}
                          className="font-mono font-semibold text-indigo-600 hover:underline"
                        >
                          {b.batchNo}
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {b.mfgDate && <span>Mfg {b.mfgDate.toLocaleDateString("en-IN")}</span>}
                          {b.expiry && (
                            <Badge tone={isExp ? "red" : "slate"}>
                              Exp {b.expiry.toLocaleDateString("en-IN")}
                            </Badge>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>

          {/* Right column: Manufacturer & CTA */}
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Manufactured / marketed by</p>
              <div className="mt-4 flex items-center gap-3">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white shadow-sm"
                  style={product.company.brandColor ? { background: product.company.brandColor } : undefined}
                >
                  {companyInitials || <Building2 className="h-5 w-5" aria-hidden />}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{c.name}</p>
                  <p className="text-xs text-emerald-700">Verified brand on LabelForge</p>
                  <p className="text-xs text-slate-500">{countryName(c.countryCode)}</p>
                </div>
              </div>

              <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-600">
                {c.address && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    <p>
                      {c.address}
                      {c.city && `, ${c.city}`}
                      {c.state && `, ${c.state}`}
                      {c.pincode && ` - ${c.pincode}`}
                    </p>
                  </div>
                )}
                {c.gstin && (
                  <div className="flex items-start gap-2.5">
                    <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    <p className="font-mono text-xs text-slate-700">GSTIN: {c.gstin}</p>
                  </div>
                )}
                {c.fssaiNo && (
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    <p className="font-mono text-xs text-slate-700">FSSAI Lic. No. {c.fssaiNo}</p>
                  </div>
                )}
                {c.phone && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                      <a href={`tel:${c.phone}`} className="hover:text-indigo-600">
                        {c.phone}
                      </a>
                    </div>
                    <a
                      href={`https://wa.me/${c.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Question about ${product.name}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex text-sm font-medium text-emerald-700 hover:underline"
                    >
                      WhatsApp the brand
                    </a>
                  </div>
                )}
                {c.email && (
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    <a href={`mailto:${c.email}`} className="truncate hover:text-indigo-600">
                      {c.email}
                    </a>
                  </div>
                )}
              </div>
            </section>

            <ReportForm gtin={product.gtin} />

            <section className="rounded-3xl bg-slate-950 p-6 text-white shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">For brands</p>
              <h3 className="mt-2 text-base font-semibold">Protect your products with LabelForge</h3>
              <p className="mt-2 text-sm text-slate-400">
                Print GS1 barcodes and let customers verify every pack with a single scan.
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
