import { normalizeData } from "./symbologies";

export const FREE_SYMBOLOGIES = ["ean13", "ean8", "upca", "itf14", "code128", "qrcode"] as const;
export type FreeSymbology = (typeof FREE_SYMBOLOGIES)[number];

export function isFreeSymbology(value: string): value is FreeSymbology {
  return (FREE_SYMBOLOGIES as readonly string[]).includes(value);
}

/** Picks a free barcode type from the value the user typed. */
export function detectFreeSymbology(raw: string): FreeSymbology {
  const input = raw.trim();
  if (/^\d{7,8}$/.test(input)) return "ean8";
  if (/^\d{11}$/.test(input)) return "upca";
  if (/^\d{12,13}$/.test(input)) return "ean13";
  if (/^\d{14}$/.test(input)) return "itf14";
  return "code128";
}

export function resolveFreeBarcode(raw: string, requested: string): { ok: true; symbology: FreeSymbology; data: string } | { ok: false; errors: string[] } {
  const symbology = requested === "auto" || !requested ? detectFreeSymbology(raw) : requested;
  if (!isFreeSymbology(symbology)) return { ok: false, errors: ["Choose a supported barcode type"] };
  const result = normalizeData(symbology, raw);
  if (!result.ok) return result;
  return { ok: true, symbology, data: result.data };
}
