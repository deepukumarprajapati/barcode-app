import "server-only";
import { jsPDF } from "jspdf";
import { renderPng } from "@/lib/barcode/render";

function pngSize(png: Buffer): { width: number; height: number } {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

export async function generateFreeQrPdf(opts: {
  data: string;
  title: string;
  summary: string;
  caption?: string;
  scale?: number;
}): Promise<ArrayBuffer> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = 210;
  const margin = 18;
  const scale = Math.min(8, Math.max(2, opts.scale ?? 5));

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("QR Code", pageWidth / 2, 28, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text(opts.title, pageWidth / 2, 38, { align: "center" });

  if (opts.caption?.trim()) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    const caption = doc.splitTextToSize(opts.caption.trim(), pageWidth - margin * 2);
    doc.text(caption, pageWidth / 2, 48, { align: "center" });
  }

  const png = await renderPng({
    symbology: "qrcode",
    data: opts.data,
    scale,
    showText: false,
  });
  const pixels = pngSize(png);
  const mmPerPx = 25.4 / 96;
  let w = pixels.width * mmPerPx;
  let h = pixels.height * mmPerPx;
  const max = 90;
  if (w > max || h > max) {
    const shrink = Math.min(max / w, max / h);
    w *= shrink;
    h *= shrink;
  }

  const imageY = opts.caption?.trim() ? 58 : 50;
  doc.addImage(`data:image/png;base64,${png.toString("base64")}`, "PNG", (pageWidth - w) / 2, imageY, w, h);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const summary = doc.splitTextToSize(opts.summary, pageWidth - margin * 2);
  doc.text(summary, pageWidth / 2, imageY + h + 12, { align: "center" });

  doc.setFontSize(9);
  doc.text("Made with LabelForge free tools", pageWidth / 2, 285, { align: "center" });

  return doc.output("arraybuffer");
}
