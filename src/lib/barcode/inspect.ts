import { computeCheckDigit, isDigits, isValidGtin, toGtin14 } from "./gtin";
import { isLabelForgeCountryCode } from "./labelforge-code";
import { parseScan } from "./scan-parse";
import { normalizeData } from "./symbologies";
import type { FreeSymbology } from "./detect";

export type BarcodeInspection =
  | {
      ok: true;
      input: string;
      title: string;
      summary: string;
      symbology: FreeSymbology;
      data: string;
      checkDigit: "valid" | "added" | "none";
      lookupGtin?: string;
      notes: string[];
    }
  | {
      ok: false;
      input: string;
      title: string;
      errors: string[];
      expectedCheckDigit?: number;
      corrected?: string;
      symbology?: FreeSymbology;
    };

const TYPE_NAMES: Record<FreeSymbology, string> = {
  ean13: "EAN-13",
  ean8: "EAN-8",
  upca: "UPC-A",
  itf14: "ITF-14",
  code128: "Code 128",
  qrcode: "QR Code",
};

function completed(body: string): string {
  return body + String(computeCheckDigit(body));
}

function validGtinResult(
  input: string,
  symbology: FreeSymbology,
  data: string,
  checkDigit: "valid" | "added",
  notes: string[] = [],
): BarcodeInspection {
  const name = TYPE_NAMES[symbology];
  return {
    ok: true,
    input,
    title: checkDigit === "added" ? `${name} completed` : `Valid ${name}`,
    summary:
      checkDigit === "added"
        ? `The check digit was missing. The full ${name} number is ${data}.`
        : `The check digit is correct. This is a valid ${name} number.`,
    symbology,
    data,
    checkDigit,
    lookupGtin: toGtin14(data),
    notes,
  };
}

function invalidCheck(input: string, symbology: FreeSymbology): BarcodeInspection {
  const expected = computeCheckDigit(input.slice(0, -1));
  const corrected = input.slice(0, -1) + String(expected);
  return {
    ok: false,
    input,
    title: `Invalid ${TYPE_NAMES[symbology]} check digit`,
    errors: [`The last digit should be ${expected}.`],
    expectedCheckDigit: expected,
    corrected,
    symbology,
  };
}

/** Checks a typed or scanned barcode and returns the type, check digit, and completed number. */
export function inspectBarcode(raw: string): BarcodeInspection | null {
  const input = raw.trim();
  if (!input) return null;

  if (isDigits(input)) {
    if (input.length === 7) return validGtinResult(input, "ean8", completed(input), "added");
    if (input.length === 8) {
      return isValidGtin(input) ? validGtinResult(input, "ean8", input, "valid") : invalidCheck(input, "ean8");
    }
    if (input.length === 11) return validGtinResult(input, "upca", completed(input), "added");
    if (input.length === 12) {
      if (isValidGtin(input)) {
        return validGtinResult(input, "upca", input, "valid", [
          `As an EAN-13 body, the completed number would be ${completed(input)}.`,
        ]);
      }
      return validGtinResult(input, "ean13", completed(input), "added", [
        "This 12-digit number is not a valid UPC-A, so it is treated as an EAN-13 body.",
      ]);
    }
    if (input.length === 13) {
      return isValidGtin(input) ? validGtinResult(input, "ean13", input, "valid") : invalidCheck(input, "ean13");
    }
    if (input.length === 14) {
      return isValidGtin(input) ? validGtinResult(input, "itf14", input, "valid") : invalidCheck(input, "itf14");
    }
  }

  const scanned = parseScan(input);
  if (scanned.gtin) {
    const notes = [
      scanned.batch ? `Batch ${scanned.batch}` : "",
      scanned.serial ? `Serial ${scanned.serial}` : "",
      scanned.expiry ? `Expiry ${scanned.expiry}` : "",
    ].filter(Boolean);
    const countryCode = isLabelForgeCountryCode(scanned.gtin);
    return {
      ok: true,
      input,
      title: countryCode
        ? "LabelForge country code"
        : scanned.kind === "digital-link"
          ? "GS1 Digital Link"
          : "GS1 barcode",
      summary: countryCode
        ? `This is LabelForge country code ${scanned.gtin}.`
        : `This code contains GTIN ${scanned.gtin}.`,
      symbology: countryCode ? "code128" : "qrcode",
      data: input,
      checkDigit: countryCode ? "none" : "valid",
      lookupGtin: scanned.gtin,
      notes,
    };
  }

  const code128 = normalizeData("code128", input);
  if (code128.ok) {
    return {
      ok: true,
      input,
      title: "Code 128 text",
      summary: "This value is not a retail GTIN. It can be encoded as Code 128 or a QR code.",
      symbology: "code128",
      data: code128.data,
      checkDigit: "none",
      notes: ["Use the barcode generator below if you want to print this value."],
    };
  }

  return {
    ok: false,
    input,
    title: "Barcode not recognised",
    errors: scanned.error ? [scanned.error, ...code128.errors] : code128.errors,
  };
}
