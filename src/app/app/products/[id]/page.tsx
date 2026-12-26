import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Globe, Monitor } from "lucide-react";
import { BarcodeImage, barcodeUrl } from "@/components/barcode-image";
import { CopyButton } from "@/components/copy-button";
import { Card, PageHeader, buttonClass } from "@/components/ui";
import { toGtin14 } from "@/lib/barcode/gtin";
import { isLabelForgeCountryCode } from "@/lib/barcode/labelforge-code";
import { countryName } from "@/lib/countries";
import { productCode, retailSymbology } from "@/lib/barcode/product-codes";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { getLanIp, isLocalHost } from "@/lib/network";
import { labelGaps } from "@/lib/label-ready";
import { deleteBatch, deleteProduct, duplicateProduct, setBatchRecalled, setProductStatus } from "../actions";
import { RecallSerialForm } from "./recall-serial-form";
import { ProductForm } from "../product-form";
import { BatchForm } from "./batch-form";

export const metadata: Metadata = { title: "Product" };

export default async function ProductPage({ params }: PageProps<"/app/products/[id]">) {
  const { id } = await params;
  const { user, companyId } = await requireCompany();
  const [product, clientBrands] = await Promise.all([
    db.product.findFirst({
      where: { id, companyId },
      include: {
        batches: { orderBy: { createdAt: "desc" } },
        mrpChanges: { orderBy: { createdAt: "desc" }, take: 8 },
        _count: { select: { scanEvents: true, barcodes: true } },
      },
    }),
    db.clientBrand.findMany({ where: { companyId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!product) notFound();

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const parsedUrl = new URL(appUrl);
  const summaryPath = `/summary/${toGtin14(product.gtin)}`;
  const isLocal = isLocalHost(parsedUrl.hostname);

  const portPart = parsedUrl.port ? `:${parsedUrl.port}` : "";
  const localhostSummaryUrl = `${parsedUrl.protocol}//localhost${portPart}${summaryPath}`;
  const lanIp = isLocal ? getLanIp() : null;
  const lanSummaryUrl = lanIp ? `${parsedUrl.protocol}//${lanIp}${portPart}${summaryPath}` : null;
  const productionSummaryUrl = `${parsedUrl.origin}${summaryPath}`;

  const latest = product.batches[0];
  const retail = { symbology: retailSymbology(product.gtin), data: product.gtin };
  const dl = productCode("digitallink", { gtin: product.gtin, batch: latest }, appUrl);
  const codes = isLabelForgeCountryCode(product.gtin)
    ? [
        { title: "Country barcode", ...retail },
        { title: "Lookup QR", ...dl },
      ]
    : [
        { title: "Retail barcode", ...retail },
        { title: latest ? `GS1-128 (batch ${latest.batchNo})` : "GS1-128", ...productCode("gs1-128", { gtin: product.gtin, batch: latest }, appUrl) },
        { title: "Digital Link QR", ...dl },
      ];

  const shareLinks = isLocal
    ? [
        {
          title: "Localhost path",
          subtitle: "Use on this computer",
          url: localhostSummaryUrl,
          Icon: Monitor,
        },
        ...(lanSummaryUrl
          ? [
              {
                title: "Local network host path",
                subtitle: "Scan from phone on the same Wi-Fi",
                url: lanSummaryUrl,
                Icon: Globe,
              },
            ]
          : []),
      ]
    : [
        {
          title: "Public summary path",
          subtitle: "Share or print this QR for customers",
          url: productionSummaryUrl,
          Icon: Globe,
        },
      ];

  return (
    <>
      <PageHeader
        title={product.name}
        description={`GTIN ${product.gtin} - ${countryName(user.company?.countryCode)} - ${product.status === "ACTIVE" ? "Active" : "Discontinued"} - ${product._count.barcodes} barcodes saved - ${product._count.scanEvents} consumer scans`}
        actions={
          <>
            <Link href={summaryPath} target="_blank" className={buttonClass("secondary")}>
              Public summary
            </Link>
            <Link
              href={`/app/labels?product=${product.id}${product.batches[0] ? `&batch=${product.batches[0].id}` : ""}`}
              className={buttonClass()}
            >
              Print labels
            </Link>
            <form action={duplicateProduct}>
              <input type="hidden" name="id" value={product.id} />
              <button className={buttonClass("secondary")}>Duplicate</button>
            </form>
            <form action={setProductStatus}>
              <input type="hidden" name="id" value={product.id} />
              <input type="hidden" name="status" value={product.status === "ACTIVE" ? "DISCONTINUED" : "ACTIVE"} />
              <button className={buttonClass("secondary")}>
                {product.status === "ACTIVE" ? "Discontinue" : "Restore"}
              </button>
            </form>
            <form action={deleteProduct}>
              <input type="hidden" name="id" value={product.id} />
              <button className={buttonClass("secondary", "text-red-600")}>Delete</button>
            </form>
          </>
        }
      />

      {labelGaps({ ...product, fssaiNo: user.company?.fssaiNo ?? null }).length > 0 && (
        <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          Label fields still empty: {labelGaps({ ...product, fssaiNo: user.company?.fssaiNo ?? null }).join(", ")}.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {codes.map((c) => (
          <Card key={c.title} className="flex flex-col items-center gap-3 p-4">
            <p className="text-sm font-medium text-slate-700">{c.title}</p>
            <BarcodeImage symbology={c.symbology} data={c.data} className="h-28 max-w-full object-contain" />
            <div className="flex max-w-full items-center gap-1 rounded-lg bg-slate-50 pl-2.5 pr-1 py-0.5 ring-1 ring-slate-200/70">
              {c.symbology === "qrcode" ? (
                <a
                  href={c.data}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 max-w-full truncate font-mono text-xs text-indigo-600 hover:underline"
                  title={`Open ${c.data} in a new tab`}
                >
                  {c.data}
                </a>
              ) : (
                <p className="max-w-full truncate font-mono text-xs text-slate-600" title={c.data}>
                  {c.data}
                </p>
              )}
              <CopyButton text={c.data} label={`Copy ${c.title}`} />
            </div>
            <div className="flex gap-3 text-xs">
              <a className="text-indigo-600 hover:underline" href={barcodeUrl(c.symbology, c.data, { format: "png", download: true })}>
                PNG
              </a>
              <a className="text-indigo-600 hover:underline" href={barcodeUrl(c.symbology, c.data, { download: true })}>
                SVG
              </a>
            </div>
          </Card>
        ))}
      </div>

      {/* Public summary QR codes: localhost + local network host */}
      <div className={`mt-4 grid gap-4 ${shareLinks.length > 1 ? "md:grid-cols-2" : ""}`}>
        {shareLinks.map(({ title, subtitle, url, Icon }) => (
          <Card key={title} className="flex items-center gap-5 p-4">
            <div className="shrink-0 rounded-xl bg-white p-2 ring-1 ring-slate-200">
              <BarcodeImage symbology="qrcode" data={url} className="h-24 w-24 object-contain" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-indigo-600" aria-hidden />
                <p className="text-sm font-semibold text-slate-900">{title}</p>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
              <div className="mt-2.5 flex items-center gap-1 rounded-lg bg-slate-50 pl-2.5 pr-1 py-1 ring-1 ring-slate-200/70">
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate font-mono text-xs text-indigo-600 hover:underline"
                  title={url}
                >
                  {url}
                </a>
                <CopyButton text={url} label={`Copy ${title}`} />
              </div>
              <div className="mt-2 flex gap-3 text-xs">
                <a className="text-indigo-600 hover:underline" href={barcodeUrl("qrcode", url, { format: "png", download: true })}>
                  PNG
                </a>
                <a className="text-indigo-600 hover:underline" href={barcodeUrl("qrcode", url, { download: true })}>
                  SVG
                </a>
                <a
                  className="text-indigo-600 hover:underline"
                  href={`https://wa.me/?text=${encodeURIComponent(`Verify ${product.name}: ${url}`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <h2 className="mb-4 font-semibold text-slate-900">Product details</h2>
          <ProductForm
            clientBrands={clientBrands}
            product={{
              id: product.id,
              name: product.name,
              brand: product.brand,
              sku: product.sku,
              gtin: product.gtin,
              mrp: product.mrp ? product.mrp.toNumber() : null,
              netQuantity: product.netQuantity,
              unit: product.unit,
              hsnCode: product.hsnCode,
              category: product.category,
              description: product.description,
              imageUrl: product.imageUrl,
              countryOfOrigin: product.countryOfOrigin,
              foodMark: product.foodMark,
              ingredients: product.ingredients,
              allergens: product.allergens,
              nutrition: product.nutrition,
              storageInstructions: product.storageInstructions,
              unitsPerCase: product.unitsPerCase,
              clientBrandId: product.clientBrandId,
            }}
          />
          {product.mrpChanges.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">MRP history</h3>
              <ul className="mt-2 space-y-1 text-sm text-slate-600">
                {product.mrpChanges.map((c) => (
                  <li key={c.id}>
                    {c.oldMrp ? `Rs. ${Number(c.oldMrp).toFixed(2)}` : "No MRP"} → {c.newMrp ? `Rs. ${Number(c.newMrp).toFixed(2)}` : "No MRP"}
                    <span className="text-xs text-slate-400"> · {c.createdAt.toLocaleDateString("en-IN")}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="font-semibold text-slate-900">Batches</h2>
          <p className="mt-1 text-sm text-slate-500">The GTIN stays the same. Each batch has its own dates.</p>
          <BatchForm productId={product.id} />
          <ul className="mt-4 divide-y divide-slate-100">
            {product.batches.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-mono font-medium">{b.batchNo}</p>
                  <p className="text-xs text-slate-500">
                    {b.mfgDate && `Mfg ${b.mfgDate.toLocaleDateString("en-IN")}`}
                    {b.expiry && ` - Exp ${b.expiry.toLocaleDateString("en-IN")}`}
                    {b.quantity != null && ` - ${b.quantity.toLocaleString("en-IN")} units`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Link href={`/app/labels?product=${product.id}&batch=${b.id}`} className="text-xs text-indigo-600 hover:underline">
                    Print
                  </Link>
                  <form action={setBatchRecalled}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="recalled" value={b.recalled ? "false" : "true"} />
                    <button className="text-xs text-amber-700 hover:text-amber-600">{b.recalled ? "Clear recall" : "Recall"}</button>
                  </form>
                  <form action={deleteBatch}>
                    <input type="hidden" name="id" value={b.id} />
                    <button className="text-xs text-red-600 hover:text-red-500">Delete</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
          <RecallSerialForm productId={product.id} />
        </Card>
      </div>
    </>
  );
}
