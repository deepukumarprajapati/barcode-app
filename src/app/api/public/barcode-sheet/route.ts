import { resolveFreeBarcode } from "@/lib/barcode/detect";
import { generateFreeBarcodeSheet, type FreeSheetItem } from "@/lib/barcode/free-sheet";

const MAX_ITEMS = 40;
const MAX_COPIES = 50;
const MAX_LABELS = 200;

function copiesOf(value: unknown): number {
  const copies = Math.floor(Number(value) || 1);
  return Math.min(MAX_COPIES, Math.max(1, copies));
}

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    items?: unknown;
    scale?: unknown;
    heightMm?: unknown;
    printSize?: unknown;
    startAt?: unknown;
  } | null;
  if (!body || !Array.isArray(body.items) || body.items.length === 0) {
    return Response.json({ error: "Add at least one barcode." }, { status: 400 });
  }
  if (body.items.length > MAX_ITEMS) {
    return Response.json({ error: `You can download up to ${MAX_ITEMS} barcodes at a time.` }, { status: 400 });
  }

  const items: FreeSheetItem[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of body.items.entries()) {
    if (!raw || typeof raw !== "object") {
      return Response.json({ error: `Row ${index + 1} is not valid.` }, { status: 400 });
    }
    const row = raw as Record<string, unknown>;
    const resolved = resolveFreeBarcode(clip(row.code, 200), clip(row.symbology, 20) || "auto");
    if (!resolved.ok) {
      return Response.json({ error: `Row ${index + 1}: ${resolved.errors.join(", ")}` }, { status: 400 });
    }
    if (seen.has(resolved.data)) {
      return Response.json({ error: `Row ${index + 1}: this barcode number is already in the list.` }, { status: 400 });
    }
    seen.add(resolved.data);
    const item = {
      symbology: resolved.symbology,
      data: resolved.data,
      name: clip(row.name, 60),
      brand: clip(row.brand, 40),
      mrp: clip(row.mrp, 12),
      quantity: clip(row.quantity, 24),
    };
    const copies = copiesOf(row.copies);
    for (let copy = 0; copy < copies; copy++) items.push(item);
  }
  if (items.length > MAX_LABELS) {
    return Response.json({ error: `You can print up to ${MAX_LABELS} labels at a time.` }, { status: 400 });
  }

  try {
    const scale = Math.min(8, Math.max(1, Number(body.scale) || 3));
    const heightMm = Math.min(40, Math.max(8, Number(body.heightMm) || 14));
    const pdf = await generateFreeBarcodeSheet(items, { scale, heightMm }, body.printSize, body.startAt);
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="barcodes.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message || "Could not create the PDF." }, { status: 400 });
  }
}
