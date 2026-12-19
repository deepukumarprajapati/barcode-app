import { randomInt } from "node:crypto";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { formatMonthYear, productCode, type CodeKind } from "@/lib/barcode/product-codes";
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
  codeKind: z.enum(["retail", "gs1-128", "gs1datamatrix", "digitallink"]),
  serialize: z.boolean().default(false),
  preview: z.boolean().default(false),
  show: z.object({
    name: z.boolean(),
    mrp: z.boolean(),
    netQty: z.boolean(),
    batch: z.boolean(),
    dates: z.boolean(),
    company: z.boolean(),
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

  const [company, products] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId } }),
    db.product.findMany({
      where: { companyId, id: { in: items.map((i) => i.productId) } },
      include: { batches: true },
    }),
  ]);
  const productMap = new Map(products.map((p) => [p.id, p]));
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
    if (show.name) lines.push(product.name);
    if (show.mrp && product.mrp) lines.push(`MRP Rs. ${product.mrp.toFixed(2)} (incl. of all taxes)`);
    if (show.netQty && product.netQuantity) lines.push(`Net Qty: ${product.netQuantity} ${product.unit ?? ""}`.trim());
    if (show.batch && batch) lines.push(`Batch: ${batch.batchNo}`);
    if (show.dates && batch?.mfgDate) lines.push(`Mfg: ${formatMonthYear(batch.mfgDate)}`);
    if (show.dates && batch?.expiry) lines.push(`Exp: ${formatMonthYear(batch.expiry)}`);
    if (show.company) lines.push(company.name);

    const copies = preview ? (layout.sheet ? Math.min(item.copies, perPage) : 1) : item.copies;
    for (let c = 0; c < copies; c++) {
      const serial = serialize ? newSerial() : undefined;
      const code = productCode(codeKind as CodeKind, { gtin: product.gtin, batch, serial }, appUrl);
      labels.push({ ...code, lines: serial ? [...lines, `S/N: ${serial}`] : lines });
      if (serial || c === 0) {
        records.push({ productId: product.id, batchId: batch?.id ?? null, symbology: code.symbology, data: code.data, serial: serial ?? null });
      }
    }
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
