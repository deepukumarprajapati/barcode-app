import { isCountryCode } from "@/lib/countries";

export const LABELFORGE_SERIAL_DIGITS = 11;
export const LABELFORGE_COUNTRY_CAPACITY = 100_000_000_000;

export function normalizeProductCode(value: string): string {
  return value.trim().toUpperCase();
}

export function isLabelForgeCountryCode(value: string): boolean {
  const code = normalizeProductCode(value);
  return /^[A-Z]{2}\d{11}$/.test(code) && isCountryCode(code.slice(0, 2));
}

export function labelForgeCountryCodeError(value: string): string | null {
  const code = normalizeProductCode(value);
  if (!/^[A-Z]{2}\d{11}$/.test(code)) {
    return "LabelForge country codes are 2 letters and 11 digits, such as IN00000000001";
  }
  if (!isCountryCode(code.slice(0, 2))) return "Unknown country code";
  return null;
}

export function buildLabelForgeCountryCode(countryCode: string, serial: number): string {
  if (!isCountryCode(countryCode)) throw new Error("Choose a country");
  if (!Number.isInteger(serial) || serial < 1 || serial >= LABELFORGE_COUNTRY_CAPACITY) {
    throw new Error(`No LabelForge barcode numbers left for ${countryCode}`);
  }
  return countryCode + String(serial).padStart(LABELFORGE_SERIAL_DIGITS, "0");
}

export function isProductLookupCode(value: string): boolean {
  return /^\d{8,14}$/.test(value) || isLabelForgeCountryCode(value);
}
