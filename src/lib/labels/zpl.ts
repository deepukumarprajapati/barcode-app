import { getAi, isFixedLength, parseElementString } from "@/lib/barcode/gs1";
import { fitZplFont } from "./fit";
import type { LabelItem, LabelLayout } from "./layouts";

const DOTS_PER_MM = 8; // 203 dpi printers

function clean(text: string): string {
  return text.replace(/[\^~]/g, " ");
}

/** Concatenated GS1 data with `_1` (FNC1) after variable-length fields, for ^BX with escape char `_`. */
function gs1DataMatrixPayload(elementString: string): string {
  const fields = parseElementString(elementString);
  return (
    "_1" +
    fields
      .map((f, i) => {
        const needsSep = !isFixedLength(getAi(f.ai)!) && i < fields.length - 1;
        return f.ai + f.value + (needsSep ? "_1" : "");
      })
      .join("")
  );
}

function barcodeCommand(item: LabelItem, heightDots: number, moduleDots: number): string {
  const d = clean(item.data);
  switch (item.symbology) {
    case "ean13":
      return `^BY${moduleDots}^BEN,${heightDots},Y,N^FD${d.slice(0, 12)}^FS`;
    case "upca":
      return `^BY${moduleDots}^BUN,${heightDots},Y,N,Y^FD${d.slice(0, 11)}^FS`;
    case "ean8":
      return `^BY${moduleDots}^B8N,${heightDots},Y,N^FD${d.slice(0, 7)}^FS`;
    case "itf14":
      return `^BY${moduleDots}^B2N,${heightDots},Y,N,N^FD${d}^FS`;
    case "code128":
      return `^BY${moduleDots}^BCN,${heightDots},Y,N,N^FD${d}^FS`;
    case "gs1-128":
      return `^BY${moduleDots}^BCN,${heightDots},Y,N,N,D^FD${d}^FS`;
    case "qrcode":
      return `^BQN,2,${Math.max(2, moduleDots + 1)}^FDQA,${d}^FS`;
    case "datamatrix":
      return `^BXN,${moduleDots + 2},200^FD${d}^FS`;
    case "gs1datamatrix":
      return `^BXN,${moduleDots + 2},200,,,,_^FD${gs1DataMatrixPayload(item.data)}^FS`;
    default:
      throw new Error(`${item.symbology} is not supported for ZPL output, use PDF instead`);
  }
}

export function generateZpl(items: LabelItem[], layout: LabelLayout): string {
  const w = Math.round(layout.labelWidth * DOTS_PER_MM);
  const h = Math.round(layout.labelHeight * DOTS_PER_MM);
  const pad = Math.round(1.5 * DOTS_PER_MM);
  const maxLines = items.reduce((n, item) => Math.max(n, item.lines.length), 0);
  const font = fitZplFont(maxLines, h, pad, Math.min(30, Math.round(h / 7)));
  const lineStep = font + 3;
  const moduleDots = layout.labelWidth >= 70 ? 3 : 2;

  return items
    .map((item) => {
      const lines = item.lines;
      const text = lines
        .map((line, i) => `^FO${pad},${pad + i * lineStep}^A0N,${font},${font}^FB${w - pad * 2},1,0,C^FD${clean(line)}^FS`)
        .join("\n");
      const barcodeTop = pad + lines.length * lineStep + 4;
      const barcodeHeight = Math.max(30, h - barcodeTop - pad - font - 6);
      return [
        "^XA",
        "^CI28",
        `^PW${w}`,
        `^LL${h}`,
        text,
        `^FO${pad},${barcodeTop}`,
        barcodeCommand(item, barcodeHeight, moduleDots),
        "^XZ",
      ].join("\n");
    })
    .join("\n");
}
