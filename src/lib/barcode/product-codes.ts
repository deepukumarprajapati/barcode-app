import { buildElementString, toYymmdd, type AiField } from "./gs1";
import { isStoreLocalGtin, toGtin14, withCheckDigit } from "./gtin";
import { isLabelForgeCountryCode } from "./labelforge-code";
import type { SymbologyId } from "./symbologies";

export type CodeKind = "retail" | "gs1-128" | "gs1datamatrix" | "digitallink" | "carton" | "pallet" | "weight";

export const CODE_KINDS: { id: CodeKind; label: string; hint: string }[] = [
  { id: "retail", label: "Retail (EAN-13 / UPC-A)", hint: "GTIN only, for shop checkout" },
  { id: "gs1-128", label: "GS1-128", hint: "GTIN + batch + dates, for cartons" },
  { id: "gs1datamatrix", label: "GS1 DataMatrix", hint: "GTIN + batch + expiry + serial, for pharma" },
  { id: "digitallink", label: "Digital Link QR", hint: "Scan to verify and see product page" },
  { id: "carton", label: "Carton ITF-14", hint: "Outer carton barcode for the same product" },
  { id: "pallet", label: "Pallet SSCC", hint: "GS1-128 pallet label. Needs a GS1 company prefix." },
  { id: "weight", label: "In-store weight", hint: "Store barcode with the pack weight. In-store numbers only." },
];

export function retailSymbology(gtin: string): SymbologyId {
  if (isLabelForgeCountryCode(gtin)) return "code128";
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
  unitsPerCase?: number | null;
  netQuantity?: string | null;
  unit?: string | null;
  gs1Prefix?: string | null;
}

export function cartonGtin14(gtin: string): string {
  const thirteen = toGtin14(gtin).slice(1);
  return withCheckDigit(`1${thirteen.slice(0, 12)}`);
}

export function weightBarcode(gtin: string, netQuantity: string | null | undefined, unit: string | null | undefined): string {
  if (!isStoreLocalGtin(gtin)) throw new Error("Weight barcodes are only for in-store numbers");
  const amount = Number(netQuantity);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter a net quantity before printing a weight barcode");
  const grams = unit === "kg" ? Math.round(amount * 1000) : unit === "g" || !unit ? Math.round(amount) : NaN;
  if (!Number.isFinite(grams) || grams < 1 || grams > 99999) throw new Error("Weight barcode needs a weight from 1 g to 99.999 kg");
  const thirteen = toGtin14(gtin).slice(1);
  return withCheckDigit(thirteen.slice(0, 7) + String(grams).padStart(5, "0"));
}

export function buildSscc(prefix: string, serialRef: string): string {
  const body = `0${prefix}${serialRef}`.slice(0, 17).padEnd(17, "0");
  if (!/^\d{17}$/.test(body)) throw new Error("Could not build a pallet number from this GS1 prefix");
  return withCheckDigit(body);
}

export function productCode(kind: CodeKind, src: CodeSource, appUrl: string): { symbology: SymbologyId; data: string } {
  const gtin14 = toGtin14(src.gtin);
  if (isLabelForgeCountryCode(src.gtin) && kind !== "retail" && kind !== "digitallink") {
    throw new Error("Country-code products print as Code 128 or QR. Carton, pallet, GS1 and weight labels need a numeric GTIN.");
  }
  switch (kind) {
    case "retail":
      return { symbology: retailSymbology(src.gtin), data: src.gtin };
    case "carton":
      return { symbology: "itf14", data: cartonGtin14(src.gtin) };
    case "weight":
      return { symbology: "ean13", data: weightBarcode(src.gtin, src.netQuantity, src.unit) };
    case "pallet": {
      if (!src.gs1Prefix) throw new Error("Add a GS1 company prefix before printing pallet labels");
      const serial = (src.serial ?? "1").replace(/\D/g, "").padStart(Math.max(1, 16 - src.gs1Prefix.length), "0");
      const fields: AiField[] = [
        { ai: "00", value: buildSscc(src.gs1Prefix, serial) },
        { ai: "02", value: gtin14 },
      ];
      if (src.unitsPerCase) fields.push({ ai: "37", value: String(src.unitsPerCase) });
      if (src.batch) fields.push({ ai: "10", value: src.batch.batchNo });
      return { symbology: "gs1-128", data: buildElementString(fields) };
    }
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
