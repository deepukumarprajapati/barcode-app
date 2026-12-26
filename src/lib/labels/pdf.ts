import "server-only";
import { jsPDF } from "jspdf";
import { renderPng } from "@/lib/barcode/render";
import { getSymbology, type SymbologyId } from "@/lib/barcode/symbologies";
import { fitPdfFont, pdfLineHeight } from "./fit";
import type { LabelItem, LabelLayout } from "./layouts";

function pngSize(png: Buffer): { width: number; height: number } {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

interface Rendered {
  alias: string;
  dataUrl: string;
  width: number;
  height: number;
}

export async function generateLabelPdf(items: LabelItem[], layout: LabelLayout): Promise<ArrayBuffer> {
  const orientation = layout.labelWidth >= layout.labelHeight ? "landscape" : "portrait";
  const doc = layout.sheet
    ? new jsPDF({ unit: "mm", format: [layout.sheet.pageWidth, layout.sheet.pageHeight] })
    : new jsPDF({ unit: "mm", orientation, format: [layout.labelWidth, layout.labelHeight] });

  const cache = new Map<string, Rendered>();
  async function render(item: LabelItem): Promise<Rendered> {
    const key = `${item.symbology}|${item.data}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const png = await renderPng({ symbology: item.symbology as SymbologyId, data: item.data, scale: 4, heightMm: 12 });
    const rendered = { alias: `bc${cache.size}`, dataUrl: `data:image/png;base64,${png.toString("base64")}`, ...pngSize(png) };
    cache.set(key, rendered);
    return rendered;
  }

  const perPage = layout.sheet ? layout.sheet.columns * layout.sheet.rows : 1;
  const pad = Math.max(1, Math.min(layout.labelWidth, layout.labelHeight) * 0.05);
  const maxFontPt = Math.max(5, Math.min(10, layout.labelHeight / 4.5));
  const innerHForFit = layout.labelHeight - pad * 2;
  const maxLines = items.reduce((n, item) => Math.max(n, item.lines.length), 0);
  const fontPt = fitPdfFont(maxLines, innerHForFit, maxFontPt, Math.min(10, Math.max(6, innerHForFit * 0.38)));
  const lineHeight = pdfLineHeight(fontPt);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const slot = i % perPage;
    if (i > 0 && slot === 0) doc.addPage();

    let x = 0;
    let y = 0;
    if (layout.sheet) {
      const s = layout.sheet;
      x = s.marginLeft + (slot % s.columns) * (layout.labelWidth + s.gapX);
      y = s.marginTop + Math.floor(slot / s.columns) * (layout.labelHeight + s.gapY);
    }

    const innerW = layout.labelWidth - pad * 2;
    const innerH = layout.labelHeight - pad * 2;
    const is2D = getSymbology(item.symbology)?.dimension === "2D";

    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontPt);

    const img = await render(item);

    if (is2D) {
      const size = Math.min(innerH, innerW * 0.45);
      doc.addImage(img.dataUrl, "PNG", x + pad, y + pad + (innerH - size) / 2, size, size, img.alias, "FAST");
      const textX = x + pad + size + pad;
      const textW = innerW - size - pad;
      let ty = y + pad + lineHeight * 0.8;
      for (const [idx, line] of item.lines.entries()) {
        if (ty > y + layout.labelHeight - pad) break;
        doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
        const fitted = doc.splitTextToSize(line, textW)[0] ?? "";
        doc.text(fitted, textX, ty);
        ty += lineHeight;
      }
      continue;
    }

    const lines = item.lines;
    let ty = y + pad + lineHeight * 0.8;
    for (const [idx, line] of lines.entries()) {
      doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
      const fitted = doc.splitTextToSize(line, innerW)[0] ?? "";
      doc.text(fitted, x + layout.labelWidth / 2, ty, { align: "center" });
      ty += lineHeight;
    }
    const top = y + pad + lines.length * lineHeight + (lines.length ? pad / 2 : 0);
    const availH = y + layout.labelHeight - pad - top;
    const ratio = img.width / img.height;
    let w = innerW;
    let h = w / ratio;
    if (h > availH) {
      h = availH;
      w = h * ratio;
    }
    doc.addImage(img.dataUrl, "PNG", x + (layout.labelWidth - w) / 2, top + (availH - h) / 2, w, h, img.alias, "FAST");
  }

  return doc.output("arraybuffer");
}
