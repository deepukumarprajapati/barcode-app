import { randomInt } from "node:crypto";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { formatMonthYear, productCode, type CodeKind } from "@/lib/barcode/product-codes";
import { loadPlanFor } from "@/lib/billing/catalog";
import { db } from "@/lib/db";
import { getLayout, type LabelItem } from "@/lib/labels/layouts";
import { generateLabelPdf } from "@/lib/labels/pdf";
import { generateZpl } from "@/lib/labels/zpl";
import { readSession } from "@/lib/session";

const MAX_LABELS = 5000;
const SERIAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newSerial() {
  let s = "";
  for (let i = 0; i < 10; i++) s += SERIAL_ALPHABET[randomInt(SERIAL_ALPHABET.length)];
  return s;
}

const RequestSchema = z.object({
  layoutId: z.string(),
  format: z.enum(["pdf", "zpl"]),
  codeKind: z.enum(["retail", "gs1-128", "gs1datamatrix", "digitallink", "carton", "pallet", "weight"]),
  serialize: z.boolean().default(false),
  preview: z.boolean().default(false),
  show: z.object({
    name: z.boolean(),
    mrp: z.boolean(),
    netQty: z.boolean(),
    batch: z.boolean(),
    dates: z.boolean(),
    company: z.boolean(),
    fssai: z.boolean().default(false),
    manufacturer: z.boolean().default(false),
    care: z.boolean().default(false),
    origin: z.boolean().default(false),
    foodMark: z.boolean().default(false),
    ingredients: z.boolean().default(false),
    allergens: z.boolean().default(false),
    nutrition: z.boolean().default(false),
    storage: z.boolean().default(false),
  }),
  items: z
    .array(z.object({ productId: z.string(), batchId: z.string().optional(), copies: z.number().int().min(1).max(MAX_LABELS) }))
    .min(1, "Add at least one product"),
});

export async function POST(request: Request) {
  const session = await readSession();
  if (!session?.companyId) return new Response("Unauthorized", { status: 401 });
  const companyId = session.companyId;

  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  const { layoutId, format, codeKind, serialize, preview, show, items } = parsed.data;

  const layout = getLayout(layoutId);
  if (!layout) return Response.json({ error: "Unknown label layout" }, { status: 400 });
  const total = items.reduce((n, i) => n + i.copies, 0);
  if (total > MAX_LABELS) return Response.json({ error: `Maximum ${MAX_LABELS} labels per job` }, { status: 400 });
  if (serialize && codeKind !== "gs1datamatrix" && codeKind !== "digitallink") {
    return Response.json({ error: "Serial numbers need GS1 DataMatrix or Digital Link QR" }, { status: 400 });
  }

  const [company, products, gs1Prefix] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId } }),
    db.product.findMany({
      where: { companyId, id: { in: items.map((i) => i.productId) } },
      include: { batches: true, clientBrand: true },
    }),
    db.gs1Prefix.findFirst({ where: { companyId, kind: "GS1" }, orderBy: { createdAt: "asc" } }),
  ]);
  const productMap = new Map(products.map((p) => [p.id, p]));
  const plan = await loadPlanFor(company);
  if (format === "zpl" && !plan.zplExport && !preview) {
    return Response.json({ error: "Zebra ZPL export is included in the Business plan. Upgrade on the Billing page." }, { status: 403 });
  }
  if (serialize && !plan.serialization) {
    return Response.json({ error: "Serial numbers are included in the Enterprise plan. Upgrade on the Billing page." }, { status: 403 });
  }
  const appUrl = process.env.APP_URL ?? new URL(request.url).origin;

  const perPage = layout.sheet ? layout.sheet.columns * layout.sheet.rows : 1;
  const labels: LabelItem[] = [];
  const records: { productId: string; batchId: string | null; symbology: string; data: string; serial: string | null }[] = [];

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) return Response.json({ error: "Product not found" }, { status: 404 });
    const batch = item.batchId ? product.batches.find((b) => b.id === item.batchId) : undefined;
    if (item.batchId && !batch) return Response.json({ error: "Batch not found" }, { status: 404 });
    if ((codeKind === "gs1-128" || codeKind === "gs1datamatrix") && !batch && !serialize) {
      return Response.json({ error: `Choose a batch for ${product.name} to encode batch and expiry` }, { status: 400 });
    }

    const lines: string[] = [];
    const brand = product.clientBrand;
    const makerName = brand?.name ?? company.name;
    const makerCity = brand ? brand.city : company.city;
    const makerState = brand ? brand.state : company.state;
    const makerPhone = brand?.phone ?? company.phone;
    const makerFssai = brand?.fssaiNo ?? company.fssaiNo;
    if (show.name) lines.push(product.name);
    if (show.mrp && product.mrp) lines.push(`MRP Rs. ${product.mrp.toFixed(2)} (incl. of all taxes)`);
    if (show.netQty && product.netQuantity) lines.push(`Net Qty: ${product.netQuantity} ${product.unit ?? ""}`.trim());
    if (show.batch && batch) lines.push(`Batch: ${batch.batchNo}`);
    if (show.dates && (batch?.mfgDate || batch?.expiry)) {
      const dates = [
        batch?.mfgDate ? `Mfg: ${formatMonthYear(batch.mfgDate)}` : "",
        batch?.expiry ? `Exp: ${formatMonthYear(batch.expiry)}` : "",
      ].filter(Boolean);
      lines.push(dates.join("   "));
    }
    if (show.company) lines.push(makerName);
    if (show.foodMark && product.foodMark) {
      lines.push(product.foodMark === "VEG" ? "Veg" : product.foodMark === "EGG" ? "Contains egg" : "Non-veg");
    }
    if (show.origin && product.countryOfOrigin) lines.push(`Country of origin: ${product.countryOfOrigin}`);
    if (show.ingredients && product.ingredients) lines.push(`Ingredients: ${product.ingredients}`);
    if (show.allergens && product.allergens) lines.push(product.allergens);
    if (show.nutrition && product.nutrition) lines.push(product.nutrition);
    if (show.storage && product.storageInstructions) lines.push(product.storageInstructions);
    if (show.fssai && makerFssai) lines.push(`FSSAI Lic. No. ${makerFssai}`);
    if (show.manufacturer) {
      const place = [makerCity, makerState].filter(Boolean).join(", ");
      lines.push(place ? `Mfd by ${makerName}, ${place}` : `Mfd by ${makerName}`);
    }
    if (show.care && makerPhone) lines.push(`Customer care: ${makerPhone}`);
    if (codeKind === "carton" && product.unitsPerCase) lines.push(`${product.unitsPerCase} units`);

    const copies = preview ? (layout.sheet ? Math.min(item.copies, perPage) : 1) : item.copies;
    for (let c = 0; c < copies; c++) {
      if (preview && layout.sheet && labels.length >= perPage) break;
      const serial = serialize ? newSerial() : codeKind === "pallet" ? String(randomInt(1, 1_000_000_000)) : undefined;
      let code;
      try {
        code = productCode(
        codeKind as CodeKind,
        {
          gtin: product.gtin,
          batch,
          serial,
          unitsPerCase: product.unitsPerCase,
          netQuantity: product.netQuantity,
          unit: product.unit,
          gs1Prefix: gs1Prefix?.prefix,
        },
        appUrl,
        );
      } catch (e) {
        return Response.json({ error: (e as Error).message }, { status: 400 });
      }
      labels.push({ ...code, lines: serial && serialize ? [...lines, `S/N: ${serial}`] : lines });
      if (serial || c === 0) {
        records.push({ productId: product.id, batchId: batch?.id ?? null, symbology: code.symbology, data: code.data, serial: serial ?? null });
      }
    }
    if (preview && layout.sheet && labels.length >= perPage) break;
  }

  if (preview) {
    try {
      const pdf = await generateLabelPdf(layout.sheet ? labels.slice(0, perPage) : labels, layout);
      return new Response(pdf, {
        headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline", "Cache-Control": "no-store" },
      });
    } catch (e) {
      return Response.json({ error: (e as Error).message }, { status: 400 });
    }
  }

  let body: ArrayBuffer | string;
  try {
    body = format === "pdf" ? await generateLabelPdf(labels, layout) : generateZpl(labels, layout);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }

  await db.$transaction([
    db.barcode.createMany({ data: records.map((r) => ({ ...r, companyId, createdById: session.userId })) }),
    db.printJob.create({
      data: { companyId, createdById: session.userId, format, layout: layout.name, labelCount: labels.length },
    }),
  ]);
  await audit({
    companyId,
    userId: session.userId,
    action: "labels.print",
    entity: "printJob",
    meta: { format, layout: layout.id, count: labels.length, serialized: serialize },
  });

  const filename = `labels-${new Date().toISOString().slice(0, 10)}.${format}`;
  return new Response(body, {
    headers: {
      "Content-Type": format === "pdf" ? "application/pdf" : "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
