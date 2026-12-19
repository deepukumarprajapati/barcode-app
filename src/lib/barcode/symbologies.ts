import { computeCheckDigit, isDigits } from "./gtin";
import { parseElementString, validateAiFields } from "./gs1";

export type SymbologyId =
  | "ean13"
  | "ean8"
  | "upca"
  | "itf14"
  | "code128"
  | "qrcode"
  | "datamatrix"
  | "gs1-128"
  | "gs1datamatrix"
  | "gs1qrcode";

export interface Symbology {
  id: SymbologyId;
  label: string;
  dimension: "1D" | "2D";
  gs1: boolean;
  hint: string;
  example: string;
}

export const SYMBOLOGIES: Symbology[] = [
  { id: "ean13", label: "EAN-13", dimension: "1D", gs1: false, hint: "Retail products. 12 digits, check digit added automatically.", example: "890123456789" },
  { id: "upca", label: "UPC-A", dimension: "1D", gs1: false, hint: "US/Canada retail. 11 digits, check digit added automatically.", example: "01234567890" },
  { id: "ean8", label: "EAN-8", dimension: "1D", gs1: false, hint: "Small packs. 7 digits, check digit added automatically.", example: "8901234" },
  { id: "itf14", label: "ITF-14", dimension: "1D", gs1: false, hint: "Outer cartons. 13 digits (GTIN-14 without check digit).", example: "1890123456789" },
  { id: "code128", label: "Code 128", dimension: "1D", gs1: false, hint: "Internal codes, SKUs, invoices. Any printable ASCII text.", example: "SKU-000123" },
  { id: "gs1-128", label: "GS1-128", dimension: "1D", gs1: true, hint: "Cartons and pallets with batch, expiry, serial using AIs.", example: "(01)08901234567892(17)271231(10)B001" },
  { id: "qrcode", label: "QR Code", dimension: "2D", gs1: false, hint: "URLs, text, UPI links, contact cards.", example: "https://example.com" },
  { id: "datamatrix", label: "Data Matrix", dimension: "2D", gs1: false, hint: "Small parts marking. Any text.", example: "PART-42-A" },
  { id: "gs1datamatrix", label: "GS1 DataMatrix", dimension: "2D", gs1: true, hint: "Pharma and medical devices: GTIN, batch, expiry, serial.", example: "(01)08901234567892(17)271231(10)B001(21)SN0001" },
  { id: "gs1qrcode", label: "GS1 QR Code", dimension: "2D", gs1: true, hint: "Consumer packaging with GS1 data.", example: "(01)08901234567892(10)B001" },
];

const SYMBOLOGY_MAP = new Map(SYMBOLOGIES.map((s) => [s.id, s]));

export function getSymbology(id: string): Symbology | undefined {
  return SYMBOLOGY_MAP.get(id as SymbologyId);
}

export type NormalizeResult = { ok: true; data: string } | { ok: false; errors: string[] };

function fixedDigits(input: string, bodyLength: number, label: string): NormalizeResult {
  if (!isDigits(input)) return { ok: false, errors: [`${label} must contain digits only`] };
  if (input.length === bodyLength) return { ok: true, data: input + computeCheckDigit(input) };
  if (input.length === bodyLength + 1) {
    const expected = computeCheckDigit(input.slice(0, -1));
    if (expected !== Number(input.at(-1))) {
      return { ok: false, errors: [`Invalid check digit, expected ${expected}`] };
    }
    return { ok: true, data: input };
  }
  return { ok: false, errors: [`${label} needs ${bodyLength} digits (or ${bodyLength + 1} with check digit)`] };
}

/** Validates user input for a symbology and returns the exact data string to encode. */
export function normalizeData(id: SymbologyId, raw: string): NormalizeResult {
  const input = raw.trim();
  if (!input) return { ok: false, errors: ["Enter the data to encode"] };
  switch (id) {
    case "ean13":
      return fixedDigits(input, 12, "EAN-13");
    case "upca":
      return fixedDigits(input, 11, "UPC-A");
    case "ean8":
      return fixedDigits(input, 7, "EAN-8");
    case "itf14":
      return fixedDigits(input, 13, "ITF-14");
    case "code128":
      if (!/^[\x20-\x7e]+$/.test(input)) {
        return { ok: false, errors: ["Code 128 supports printable ASCII characters only"] };
      }
      if (input.length > 80) return { ok: false, errors: ["Code 128 data is too long (max 80)"] };
      return { ok: true, data: input };
    case "qrcode":
    case "datamatrix":
      if (input.length > 2000) return { ok: false, errors: ["Data is too long (max 2000 characters)"] };
      return { ok: true, data: input };
    case "gs1-128":
    case "gs1datamatrix":
    case "gs1qrcode": {
      let fields;
      try {
        fields = parseElementString(input);
      } catch (e) {
        return { ok: false, errors: [(e as Error).message] };
      }
      const errors = validateAiFields(fields);
      if (id === "gs1-128" && input.length > 60) errors.push("GS1-128 data is too long (max 48 data characters)");
      return errors.length ? { ok: false, errors } : { ok: true, data: input };
    }
  }
}
