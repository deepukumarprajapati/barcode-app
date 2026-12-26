import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Barcode,
  Check,
  Code2,
  Factory,
  FileSpreadsheet,
  Layers,
  Lock,
  MessageCircle,
  Phone,
  Flag,
  Pill,
  Printer,
  QrCode,
  ScanLine,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { SkuCalculator } from "@/components/sku-calculator";
import { buttonClass, cn } from "@/components/ui";
import { loadPlanList, loadPlans, loadPublicOffers } from "@/lib/billing/catalog";
import { supportContact } from "@/lib/config";
import { safeJsonLd, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const features = [
  {
    icon: Layers,
    title: "Automatic GTIN management",
    body: "Each new product gets the next LabelForge country code, such as IN00000000001. Duplicates are blocked across every company.",
  },
  {
    icon: Barcode,
    title: "Every GS1 barcode type",
    body: "EAN-13, UPC-A, ITF-14, GS1-128, GS1 DataMatrix, GS1 QR, Code 128 and QR, validated against GS1 rules before you print.",
  },
  {
    icon: Sparkles,
    title: "Batch, expiry and serials",
    body: "One GTIN per product, many batches. Encode batch, manufacturing and expiry dates, and unique serials for pharma and food.",
  },
  {
    icon: Printer,
    title: "Compliant labels and ZPL",
    body: "MRP, net quantity, batch and dates on every label. A4 sheets, thermal sizes, and direct Zebra ZPL printing.",
  },
  {
    icon: ShieldCheck,
    title: "Anti-counterfeit verification",
    body: "Serialised GS1 Digital Link QR codes. Customers scan to confirm the product is genuine, and you see every scan.",
  },
  {
    icon: ScanLine,
    title: "Built-in camera scanner",
    body: "Staff check stock in the warehouse or shop with any phone camera: batch, expiry and serial status in a second.",
  },
  {
    icon: FileSpreadsheet,
    title: "Bulk CSV import",
    body: "Upload thousands of products from Excel or your billing software. GTINs are assigned automatically.",
  },
  {
    icon: Lock,
    title: "Your data, protected",
    body: "Company data is isolated, every change is audited, and you can export or delete your data at any time (DPDP Act 2023).",
  },
];

const industries = [
  { icon: ShoppingBasket, label: "FMCG & food" },
  { icon: Pill, label: "Pharma" },
  { icon: Factory, label: "Manufacturers" },
  { icon: Store, label: "Retail & D2C" },
  { icon: Printer, label: "Label printers" },
];

const stats = [
  { value: "10", label: "barcode types" },
  { value: "5,000", label: "labels per print run" },
  { value: "203 dpi", label: "native Zebra ZPL" },
  { value: "Rs. 0", label: "to get started" },
];

const steps = [
  { title: "Get your numbers", body: "LabelForge assigns each new product a unique country code, such as IN for India, plus a serial. Every country in the portal has its own range." },
  { title: "Create products", body: "Add products one by one or import a CSV. Each product gets its own barcode number." },
  { title: "Print and verify", body: "Print compliant labels, then let staff and customers verify every pack with a scan." },
];

const faqs = [
  {
    q: "Do I need a new barcode for every batch or expiry date?",
    a: "No. One product (size or variant) keeps one GTIN for life. Batch, expiry and serial numbers are added in GS1-128, DataMatrix or QR codes printed next to it.",
  },
  {
    q: "Do I need a GS1 India licence?",
    a: "LabelForge issues its own country codes, such as IN00000000001. You do not add a GS1 prefix. If a pack already has a barcode printed on it, you can type that number when you add the product.",
  },
  {
    q: "Which printers are supported?",
    a: "Any printer through PDF (A4 sheets and thermal sizes), plus direct ZPL for Zebra and compatible thermal printers so labels print at the exact size.",
  },
  {
    q: "How do customers verify my product?",
    a: "They scan the QR code on the pack or type the barcode number on the public lookup page. They see your product details and whether the serial number is genuine.",
  },
];

/** Deterministic bar widths for the decorative barcode in the hero. */
const BARS = [3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 3, 1, 1, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 2, 3, 1];

const BAR_OFFSETS = BARS.map((_, i) => BARS.slice(0, i).reduce((a, b) => a + b, 0));
const BARS_WIDTH = BARS.reduce((a, b) => a + b, 0);

function DecorativeBarcode() {
  return (
    <svg viewBox={`0 0 ${BARS_WIDTH} 60`} className="h-16 w-full" preserveAspectRatio="none" fill="currentColor" aria-hidden>
      {BARS.map((w, i) => (i % 2 === 0 ? <rect key={i} x={BAR_OFFSETS[i]} y={0} width={w} height={60} /> : null))}
    </svg>
  );
}

function LabelPreview() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-tr from-indigo-500/20 via-violet-500/10 to-sky-400/20 blur-2xl" />
      <div className="relative rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl shadow-indigo-900/10">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Product label</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">Floor Cleaner - Pink 1 L</p>
            <p className="text-sm text-slate-500">Jivanya Enterprises</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
            GS1 valid
          </span>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 text-xs">
          <div>
            <dt className="text-slate-400">MRP</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">Rs. 129.00</dd>
          </div>
          <div>
            <dt className="text-slate-400">Batch</dt>
            <dd className="mt-0.5 font-mono font-semibold text-slate-900">B26004</dd>
          </div>
          <div>
            <dt className="text-slate-400">Expiry</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">12/2027</dd>
          </div>
        </dl>
        <div className="mt-5 flex items-end gap-4">
          <div className="flex-1 text-slate-900">
            <DecorativeBarcode />
            <p className="mt-1 text-center font-mono text-xs tracking-[0.3em] text-slate-600">2509876000001</p>
          </div>
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <QrCode className="h-14 w-14" strokeWidth={1.5} aria-hidden />
          </div>
        </div>
      </div>

      <div className="absolute -top-6 left-8 hidden items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg sm:flex">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <Check className="h-4 w-4" aria-hidden />
        </span>
        <span className="font-medium text-slate-800">Genuine product</span>
      </div>
      <div className="absolute -bottom-5 -right-3 hidden items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg sm:flex">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
          <Printer className="h-4 w-4" aria-hidden />
        </span>
        <span className="font-medium text-slate-800">1,200 labels printed</span>
      </div>
    </div>
  );
}

async function LiveSkuCalculator() {
  const plans = await loadPlans();
  return (
    <SkuCalculator
      starterName={plans.STARTER.name}
      starterLimit={plans.STARTER.maxProducts}
      businessName={plans.BUSINESS.name}
      businessPriceInr={plans.BUSINESS.priceInr}
    />
  );
}

async function FreePlanCtaCopy() {
  const plans = await loadPlans();
  const limit = plans.STARTER.maxProducts;
  return (
    <p className="mx-auto mt-4 max-w-xl text-indigo-100">
      {limit == null
        ? "Start free. Set up in five minutes, no credit card required."
        : `Free for up to ${limit} products. Set up in five minutes, no credit card required.`}
    </p>
  );
}

async function PricingSection() {
  const [plans, publicOffers] = await Promise.all([loadPlanList(), loadPublicOffers()]);
  const appSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "LabelForge",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: siteUrl(),
    description:
      "GS1 barcode, GTIN management, compliant label printing (PDF & Zebra ZPL), and anti-counterfeit product verification software for Indian brands.",
    offers: plans.map((p) => ({
      "@type": "Offer",
      name: p.name,
      price: p.priceInr,
      priceCurrency: "INR",
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(appSchema) }} />
      <section id="pricing" className="scroll-mt-20 bg-slate-50/70 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Pricing</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Simple pricing in rupees</h2>
            <p className="mt-4 text-slate-600">Start free. Upgrade when you grow. Cancel anytime.</p>
            {publicOffers.length > 0 && (
              <ul className="mx-auto mt-6 max-w-xl space-y-2 text-sm text-indigo-700">
                {publicOffers.map((offer) => (
                  <li key={offer.id} className="rounded-xl bg-indigo-50 px-4 py-2">
                    {offer.publicLabel}
                    {offer.code ? ` Use code ${offer.code} at checkout.` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mx-auto mt-14 grid max-w-5xl gap-6 lg:grid-cols-3">
            {plans.map((p) => {
              const popular = p.id === "BUSINESS";
              return (
                <div
                  key={p.id}
                  className={cn(
                    "relative flex flex-col rounded-3xl bg-white p-8",
                    popular ? "shadow-2xl shadow-indigo-900/10 ring-2 ring-indigo-600" : "ring-1 ring-slate-200",
                  )}
                >
                  {popular && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                      Most popular
                    </span>
                  )}
                  <h3 className="text-lg font-semibold text-slate-900">{p.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{p.tagline}</p>
                  <p className="mt-6 flex items-baseline gap-1">
                    <span className="text-4xl font-bold tracking-tight text-slate-900">
                      {p.priceInr === 0 ? "Free" : `Rs. ${p.priceInr.toLocaleString("en-IN")}`}
                    </span>
                    {p.priceInr > 0 && <span className="text-sm text-slate-500">/ month</span>}
                  </p>
                  <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-700">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/signup"
                    className={buttonClass(popular ? "primary" : "secondary", "mt-8 w-full py-2.5")}
                  >
                    {p.priceInr === 0 ? "Start free" : `Choose ${p.name}`}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

export default function Home() {
  const { phone: supportPhone, whatsapp: whatsappNumber } = supportContact();
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }} />
      <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#how" className="hover:text-slate-900">
              How it works
            </a>
            <a href="#pricing" className="hover:text-slate-900">
              Pricing
            </a>
            <Link href="/summary" className="hover:text-slate-900">
              Verify a product
            </Link>
            <Link href="/tools" className="hover:text-slate-900">
              Free tools
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
              Log in
            </Link>
            <Link href="/signup" className={buttonClass()}>
              Start free
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-200/60 via-violet-200/50 to-sky-200/60 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-6 pb-24 pt-20 lg:grid-cols-2 lg:pt-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/70 px-3 py-1 text-xs font-semibold text-indigo-700 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Made for Indian brands - GS1 compliant
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">
              Barcodes, labels and{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500 bg-clip-text text-transparent">
                product trust
              </span>{" "}
              in one place
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
              Manage GTINs, generate every GS1 barcode type, print labels with MRP, batch and expiry, and let customers verify
              your products with a single scan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className={buttonClass("primary", "px-6 py-3 text-base")}>
                Create free account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/summary" className={buttonClass("secondary", "px-6 py-3 text-base")}>
                <Search className="h-4 w-4" aria-hidden />
                Verify a product
              </Link>
              <Link href="/tools" className={buttonClass("secondary", "px-6 py-3 text-base")}>
                <Barcode className="h-4 w-4" aria-hidden />
                Free barcode tools
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {["Free plan, no card needed", "Prices in rupees", "DPDP Act ready"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <LabelPreview />
        </div>
      </section>

      <section className="border-y border-slate-100 bg-slate-50/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-10 gap-y-4 px-6 py-8">
          <p className="text-sm font-medium text-slate-500">Built for</p>
          {industries.map(({ icon: Icon, label }) => (
            <span key={label} className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Icon className="h-4 w-4 text-indigo-500" aria-hidden />
              {label}
            </span>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-slate-200 p-6 text-center">
              <dt className="text-3xl font-bold tracking-tight text-slate-900">{s.value}</dt>
              <dd className="mt-1 text-sm text-slate-500">{s.label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="features" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Features</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">What other barcode tools miss</h2>
            <p className="mt-4 text-slate-600">From the first GTIN to the customer&apos;s scan, everything a product business needs.</p>
          </div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-900/5"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-5 font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-20 bg-slate-950 py-24 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-400">How it works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">From barcode number to printed label in minutes</h2>
          </div>
          <ol className="mt-14 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="relative rounded-2xl border border-white/10 bg-white/5 p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold">
                  {i + 1}
                </span>
                <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid items-center gap-10 overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-8 sm:p-12 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              Public verification
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">Let customers check any pack</h2>
            <p className="mt-4 text-slate-600">
              Anyone can type the barcode number or scan it with their phone to see the product, MRP, batch, expiry and the
              registered manufacturer. Counterfeit serials are flagged instantly.
            </p>
            <Link href="/summary" className={buttonClass("primary", "mt-6 px-5 py-2.5")}>
              Try the product lookup
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-indigo-900/5">
            <div className="flex gap-2">
              <div className="flex-1 rounded-xl px-3 py-2 font-mono text-sm text-slate-500 ring-1 ring-slate-200">02509876000001</div>
              <span className={buttonClass("primary")}>
                <ScanLine className="h-4 w-4" aria-hidden />
                Scan
              </span>
            </div>
            <div className="mt-4 rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
              <p className="font-semibold text-emerald-800">Genuine product</p>
              <p className="mt-1 text-sm text-emerald-700">Serial registered by Jivanya Enterprises.</p>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-slate-500">Product</dt>
              <dd className="font-medium text-slate-900">Floor Cleaner - Pink 1 L</dd>
              <dt className="text-slate-500">MRP</dt>
              <dd className="font-medium text-slate-900">Rs. 129.00</dd>
              <dt className="text-slate-500">Expiry</dt>
              <dd className="font-medium text-slate-900">Dec 2027</dd>
            </dl>
          </div>
        </div>
      </section>

      <section id="calculator" className="scroll-mt-20 mx-auto max-w-7xl px-6 pb-24">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Suspense fallback={<div className="min-h-64 rounded-3xl border border-slate-200 bg-white p-6" />}>
              <LiveSkuCalculator />
            </Suspense>
          </div>
          <div className="rounded-3xl bg-slate-950 p-6 text-white shadow-xl sm:p-8 lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-400/30">
              <Code2 className="h-3.5 w-3.5" aria-hidden />
              Retailer &amp; POS Lookup API
            </span>
            <h3 className="mt-4 text-2xl font-bold tracking-tight">Auto-fill product details in any billing software</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Retailers and POS systems can fetch product name, MRP, net quantity, HSN code, and brand directly from our public
              JSON API using the barcode number.
            </p>
            <pre className="mt-5 overflow-x-auto rounded-2xl bg-slate-900 p-4 font-mono text-xs leading-relaxed text-indigo-200 ring-1 ring-white/10">
{`GET /api/public/product/02509876000001

{
  "gtin": "2509876000001",
  "name": "Floor Cleaner - Pink 1 L",
  "brand": "Jivanya",
  "mrp": 129,
  "currency": "INR",
  "netQuantity": "1",
  "unit": "L"
}`}
            </pre>
            {(supportPhone || whatsappNumber) && (
              <div className="mt-6 flex flex-wrap gap-3 border-t border-white/10 pt-5">
                {whatsappNumber && (
                  <a
                    href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hi, I want to know more about LabelForge barcodes.")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden />
                    WhatsApp us
                  </a>
                )}
                {supportPhone && (
                  <a
                    href={`tel:${supportPhone}`}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
                  >
                    <Phone className="h-4 w-4" aria-hidden />
                    Call {supportPhone}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <Suspense
        fallback={
          <section id="pricing" className="scroll-mt-20 bg-slate-50/70 py-24">
            <div className="mx-auto max-w-7xl px-6">
              <div className="mx-auto max-w-2xl text-center">
                <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Pricing</p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Simple pricing in rupees</h2>
                <p className="mt-4 text-slate-600">Start free. Upgrade when you grow. Cancel anytime.</p>
              </div>
            </div>
          </section>
        }
      >
        <PricingSection />
      </Suspense>

      <section className="mx-auto max-w-3xl px-6 py-24">
        <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">Frequently asked questions</h2>
        <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {faqs.map((f) => (
            <details key={f.q} className="group p-6">
              <summary className="flex cursor-pointer items-center justify-between gap-4 font-medium text-slate-900">
                {f.q}
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="px-6 pb-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-800 px-8 py-16 text-center text-white sm:px-16">
          <div className="bg-grid absolute inset-0 opacity-20" />
          <div className="relative">
            <Zap className="mx-auto h-10 w-10 text-indigo-200" aria-hidden />
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Print your first compliant label today</h2>
            <Suspense
              fallback={
                <p className="mx-auto mt-4 max-w-xl text-indigo-100">
                  Start free. Set up in five minutes, no credit card required.
                </p>
              }
            >
              <FreePlanCtaCopy />
            </Suspense>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/signup" className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-indigo-700 shadow-lg transition hover:bg-indigo-50">
                Create free account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/login" className="inline-flex items-center rounded-xl px-6 py-3 font-semibold text-white ring-1 ring-white/40 transition hover:bg-white/10">
                Log in
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-4 max-w-sm text-sm text-slate-500">
              GS1 barcode, label and product verification software for Indian manufacturers, brands and printers.
            </p>
            <div className="mt-6 inline-flex max-w-sm items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50/60 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white">
                <Flag className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">Make in India</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Designed and built in India, supporting the Government of India&apos;s Make in India program.
                </p>
              </div>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Product</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-600">
              <li>
                <a href="#features" className="hover:text-slate-900">
                  Features
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-slate-900">
                  Pricing
                </a>
              </li>
              <li>
                <Link href="/summary" className="hover:text-slate-900">
                  Verify a product
                </Link>
              </li>
              <li>
                <Link href="/tools" className="hover:text-slate-900">
                  Free barcode tools
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Account</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/signup" className="hover:text-slate-900">
                  Create account
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-slate-900">
                  Log in
                </Link>
              </li>
              <li>
                <Link href="/forgot-password" className="hover:text-slate-900">
                  Reset password
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-slate-900">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-slate-900">
                  Terms
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-slate-900">
                  Contact
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-100 py-6 text-center text-xs text-slate-500">
          &copy; 2026 LabelForge. Independent barcode, label, and product verification software.
        </div>
      </footer>
    </div>
  );
}
