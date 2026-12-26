import "server-only";
import { jsPDF } from "jspdf";
import { renderPng } from "@/lib/barcode/render";
import { getLayout, LABEL_LAYOUTS, type LabelLayout } from "@/lib/labels/layouts";
import type { FreeSymbology } from "./detect";

export type FreeSheetItem = {
  symbology: FreeSymbology;
  data: string;
  name?: string;
  brand?: string;
  mrp?: string;
  quantity?: string;
};

export const DEFAULT_FREE_PRINT_SIZE = "a4-8";

export function resolveFreePrintSize(id: unknown): LabelLayout {
  if (typeof id === "string") {
    const layout = getLayout(id);
    if (layout) return layout;
  }
  return getLayout(DEFAULT_FREE_PRINT_SIZE) ?? LABEL_LAYOUTS[LABEL_LAYOUTS.length - 1];
}

function pngSize(png: Buffer): { width: number; height: number } {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

function createDoc(layout: LabelLayout): jsPDF {
  if (layout.sheet) {
    return new jsPDF({ unit: "mm", format: [layout.sheet.pageWidth, layout.sheet.pageHeight] });
  }
  const orientation = layout.labelWidth >= layout.labelHeight ? "landscape" : "portrait";
  return new jsPDF({ unit: "mm", orientation, format: [layout.labelWidth, layout.labelHeight] });
}

export async function generateFreeBarcodeSheet(
  items: FreeSheetItem[],
  size: { scale: number; heightMm: number } = { scale: 3, heightMm: 14 },
  printSize: unknown = DEFAULT_FREE_PRINT_SIZE,
  startAt: unknown = 1,
): Promise<ArrayBuffer> {
  const layout = resolveFreePrintSize(printSize);
  const doc = createDoc(layout);
  const perPage = layout.sheet ? layout.sheet.columns * layout.sheet.rows : 1;
  const skip = layout.sheet ? Math.min(perPage - 1, Math.max(0, Math.floor(Number(startAt) || 1) - 1)) : 0;
  const compact = layout.labelHeight < 30;
  const pad = compact ? 1.2 : 2.4;
  const nameSize = compact ? 6 : 10;
  const detailSize = compact ? 5 : 8;
  const nameStep = compact ? 2.6 : 5;
  const detailStep = compact ? 2.2 : 4;

  for (let i = 0; i < items.length; i++) {
    const absolute = skip + i;
    if (absolute > 0 && absolute % perPage === 0) doc.addPage();
    const slot = absolute % perPage;
    let x = 0;
    let y = 0;
    if (layout.sheet) {
      const sheet = layout.sheet;
      x = sheet.marginLeft + (slot % sheet.columns) * (layout.labelWidth + sheet.gapX);
      y = sheet.marginTop + Math.floor(slot / sheet.columns) * (layout.labelHeight + sheet.gapY);
    }
    const item = items[i];

    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, layout.labelWidth, layout.labelHeight, 1.2, 1.2);

    const lines = [
      item.name,
      item.brand,
      item.mrp ? `MRP Rs. ${item.mrp}` : "",
      item.quantity,
    ].filter((line): line is string => Boolean(line?.trim()));

    let textY = y + pad + (compact ? 1.6 : 3.2);
    doc.setTextColor(15, 23, 42);
    const maxLines = compact ? 2 : 4;
    lines.slice(0, maxLines).forEach((line, index) => {
      doc.setFont("helvetica", index === 0 ? "bold" : "normal");
      doc.setFontSize(index === 0 ? nameSize : detailSize);
      const fitted = doc.splitTextToSize(line, layout.labelWidth - pad * 2)[0] ?? "";
      doc.text(fitted, x + layout.labelWidth / 2, textY, { align: "center" });
      textY += index === 0 ? nameStep : detailStep;
    });

    const png = await renderPng({
      symbology: item.symbology,
      data: item.data,
      scale: size.scale,
      heightMm: item.symbology === "qrcode" ? Math.max(size.heightMm, 16) : size.heightMm,
      showText: true,
    });
    const pixels = pngSize(png);
    const maxW = layout.labelWidth - pad * 2;
    const maxH = Math.max(8, y + layout.labelHeight - pad - textY);
    const mmPerPx = 25.4 / 96;
    let w = pixels.width * mmPerPx;
    let h = pixels.height * mmPerPx;
    if (w > maxW || h > maxH) {
      const shrink = Math.min(maxW / w, maxH / h);
      w *= shrink;
      h *= shrink;
    }
    doc.addImage(
      `data:image/png;base64,${png.toString("base64")}`,
      "PNG",
      x + (layout.labelWidth - w) / 2,
      textY + (maxH - h) / 2,
      w,
      h,
    );
  }

  return doc.output("arraybuffer");
}
