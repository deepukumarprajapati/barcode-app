import { buildElementString, toYymmdd, type AiField } from "./gs1";
import { toGtin14 } from "./gtin";
import type { SymbologyId } from "./symbologies";

export type CodeKind = "retail" | "gs1-128" | "gs1datamatrix" | "digitallink";

export const CODE_KINDS: { id: CodeKind; label: string; hint: string }[] = [
  { id: "retail", label: "Retail (EAN-13 / UPC-A)", hint: "GTIN only, for shop checkout" },
  { id: "gs1-128", label: "GS1-128", hint: "GTIN + batch + dates, for cartons" },
  { id: "gs1datamatrix", label: "GS1 DataMatrix", hint: "GTIN + batch + expiry + serial, for pharma" },
  { id: "digitallink", label: "Digital Link QR", hint: "Scan to verify and see product page" },
];

export function retailSymbology(gtin: string): SymbologyId {
  switch (gtin.length) {
    case 8:
      return "ean8";
    case 12:
      return "upca";
    case 14:
      return "itf14";
    default:
      return "ean13";
  }
}

export interface CodeSource {
  gtin: string;
  batch?: { batchNo: string; mfgDate: Date | null; expiry: Date | null } | null;
  serial?: string;
}

export function productCode(kind: CodeKind, src: CodeSource, appUrl: string): { symbology: SymbologyId; data: string } {
  const gtin14 = toGtin14(src.gtin);
  switch (kind) {
    case "retail":
      return { symbology: retailSymbology(src.gtin), data: src.gtin };
    case "digitallink": {
      const base = appUrl.replace(/\/+$/, "");
      const params = new URLSearchParams();
      if (src.batch?.batchNo) params.set("batch", src.batch.batchNo);
      if (src.serial) params.set("serial", src.serial);
      const qs = params.toString();
      return {
        symbology: "qrcode",
        data: `${base}/summary/${gtin14}${qs ? `?${qs}` : ""}`,
      };
    }
    case "gs1-128":
    case "gs1datamatrix": {
      const fields: AiField[] = [{ ai: "01", value: gtin14 }];
      if (src.batch?.mfgDate) fields.push({ ai: "11", value: toYymmdd(src.batch.mfgDate) });
      if (src.batch?.expiry) fields.push({ ai: "17", value: toYymmdd(src.batch.expiry) });
      if (src.batch) fields.push({ ai: "10", value: src.batch.batchNo });
      if (src.serial) fields.push({ ai: "21", value: src.serial });
      return { symbology: kind, data: buildElementString(fields) };
    }
  }
}

export function formatMonthYear(date: Date | null | undefined): string {
  if (!date) return "";
  return `${String(date.getUTCMonth() + 1).padStart(2, "0")}/${date.getUTCFullYear()}`;
}
