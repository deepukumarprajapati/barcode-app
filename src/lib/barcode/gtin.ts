import { isLabelForgeCountryCode, labelForgeCountryCodeError } from "./labelforge-code";

export const GTIN_LENGTHS = [8, 12, 13, 14] as const;

export function isDigits(value: string): boolean {
  return /^\d+$/.test(value);
}

/** GS1 mod-10 check digit for a digit string that excludes the check digit. */
export function computeCheckDigit(body: string): number {
  if (!isDigits(body)) throw new Error("Check digit input must contain digits only");
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const digit = body.charCodeAt(body.length - 1 - i) - 48;
    sum += i % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (sum % 10)) % 10;
}

export function withCheckDigit(body: string): string {
  return body + computeCheckDigit(body);
}

export function isValidGtin(gtin: string): boolean {
  if (!isDigits(gtin)) return false;
  if (!(GTIN_LENGTHS as readonly number[]).includes(gtin.length)) return false;
  return computeCheckDigit(gtin.slice(0, -1)) === Number(gtin.at(-1));
}

export function gtinError(gtin: string): string | null {
  const code = gtin.trim().toUpperCase();
  if (/[A-Z]/.test(code)) return labelForgeCountryCodeError(code);
  if (!isDigits(gtin)) return "GTIN must contain digits only";
  if (!(GTIN_LENGTHS as readonly number[]).includes(gtin.length)) {
    return "GTIN must be 8, 12, 13 or 14 digits";
  }
  const expected = computeCheckDigit(gtin.slice(0, -1));
  if (expected !== Number(gtin.at(-1))) {
    return `Invalid check digit, expected ${expected}`;
  }
  return null;
}

export function toGtin14(gtin: string): string {
  if (!isDigits(gtin)) return gtin.trim().toUpperCase();
  return gtin.padStart(14, "0");
}

/** Normalises a GTIN-14 with leading zeros back to the shortest standard length. */
export function toDisplayGtin(gtin: string): string {
  if (gtin.length !== 14) return gtin;
  if (gtin.startsWith("000000")) return gtin.slice(6);
  if (gtin.startsWith("00")) return gtin.slice(2);
  if (gtin.startsWith("0")) return gtin.slice(1);
  return gtin;
}

export function prefixCapacity(prefix: string): number {
  return 10 ** (12 - prefix.length);
}

export function prefixError(prefix: string, kind: "GS1" | "RCN" | "LABELFORGE"): string | null {
  if (!isDigits(prefix)) return "Prefix must contain digits only";
  if (kind === "LABELFORGE") {
    if (!/^29\d{5}$/.test(prefix)) return "LabelForge prefixes are 7 digits and start with 29";
    return null;
  }
  if (kind === "RCN") {
    const n = Number(prefix.slice(0, 2));
    if (prefix.startsWith("29")) return "Prefixes starting with 29 are LabelForge numbers";
    if (prefix.length < 2 || prefix.length > 11 || n < 20 || n > 28) {
      return "Restricted circulation prefixes must start with 20-28";
    }
    return null;
  }
  if (prefix.length < 6 || prefix.length > 11) {
    return "GS1 company prefix must be 6 to 11 digits";
  }
  const n = Number(prefix.slice(0, 2));
  if (n >= 20 && n <= 29) return "Prefixes 20-29 are restricted circulation numbers, choose RCN";
  return null;
}

/** All stored forms of the same GTIN: as entered, GTIN-14, and the shortest display form. */
export function gtinLookupKeys(gtin: string): string[] {
  if (!isDigits(gtin)) return [gtin.trim().toUpperCase()];
  const gtin14 = toGtin14(gtin);
  return [...new Set([gtin, gtin14, toDisplayGtin(gtin14)])];
}

export const LABELFORGE_PREFIX = "851";
export const LABELFORGE_CAPACITY = 1_000_000_000;

/** LabelForge portal numbers use a country code such as IN. Older numbers started with 851 or 29. All stay unique across every company. */
export function isLabelForgeGtin(gtin: string): boolean {
  if (isLabelForgeCountryCode(gtin)) return true;
  if (!isDigits(gtin)) return false;
  const thirteen = toGtin14(gtin).slice(1);
  return thirteen.startsWith(LABELFORGE_PREFIX) || thirteen.startsWith("29");
}

/**
 * Restricted-circulation numbers (02, 04, 20-28) are only unique inside one store,
 * so two companies may use the same RCN. Other GTINs must be unique across companies.
 */
export function isStoreLocalGtin(gtin: string): boolean {
  if (isLabelForgeGtin(gtin) || !isDigits(gtin)) return false;
  const thirteen = toGtin14(gtin).slice(1);
  if (thirteen.startsWith("02") || thirteen.startsWith("04")) return true;
  const prefix = Number(thirteen.slice(0, 2));
  return prefix >= 20 && prefix <= 28;
}

/** Builds a GTIN-13 from a company prefix and a sequential item reference. */
export function buildGtin13(prefix: string, itemRef: number): string {
  const refLength = 12 - prefix.length;
  if (refLength < 1) throw new Error("Prefix is too long for GTIN-13");
  if (!Number.isInteger(itemRef) || itemRef < 0 || itemRef >= 10 ** refLength) {
    throw new Error(`Prefix ${prefix} has no item references left`);
  }
  return withCheckDigit(prefix + String(itemRef).padStart(refLength, "0"));
}
