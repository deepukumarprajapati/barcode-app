import { gtinError, toGtin14 } from "./gtin";
import { isLabelForgeCountryCode, normalizeProductCode } from "./labelforge-code";

/**
 * Parses text decoded from a barcode or QR code into GS1 fields.
 * Pure function: no database or server access, so it can run in tests and in the browser.
 *
 * Accepted inputs:
 * - GS1 Digital Link URL: https://host/01/{gtin14}/10/{batch}/21/{serial}?17={yymmdd}
 * - GS1 element string with brackets: (01)09012345678908(10)ABC(21)123
 * - GS1-128 raw data (FNC1 separators may appear as \u001d)
 * - Retail GTIN digits: EAN-8, UPC-A, EAN-13, GTIN-14 (check digit is verified)
 */
export type ScanKind = "digital-link" | "gs1" | "gtin" | "unknown";

export interface ParsedScan {
  kind: ScanKind;
  /** GTIN normalised to 14 digits. */
  gtin?: string;
  batch?: string;
  serial?: string;
  /** Expiry as YYMMDD, as encoded in AI 17. */
  expiry?: string;
  error?: string;
}

const GS = "\u001d";

/** AIs that have a fixed length (value length excluding the AI itself). */
const FIXED_LENGTH: Record<string, number> = {
  "00": 18,
  "01": 14,
  "02": 14,
  "11": 6,
  "13": 6,
  "15": 6,
  "17": 6,
  "410": 13,
  "422": 3,
};

/** AIs whose value is variable length and ends at a GS separator or end of input. */
const VARIABLE_LENGTH = new Set(["10", "21", "30", "37", "240", "241", "400"]);

const SUPPORTED_AIS = new Set(["01", "10", "17", "21"]);

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isYymmdd(value: string): boolean {
  return /^\d{6}$/.test(value);
}

function fromFields(fields: Record<string, string>, kind: ScanKind = "gs1"): ParsedScan {
  const { "01": gtinRaw, "10": batch, "17": expiry, "21": serial } = fields;
  if (!gtinRaw) return { kind: "unknown", error: "No GTIN (AI 01) found in this code." };
  if (!/^\d{14}$/.test(gtinRaw)) return { kind: "unknown", error: "GTIN (AI 01) must be 14 digits." };
  const gtinErr = gtinError(gtinRaw);
  if (gtinErr) return { kind: "unknown", error: `GTIN check digit is wrong: ${gtinErr}` };
  if (expiry && !isYymmdd(expiry)) return { kind: "unknown", error: "Expiry (AI 17) must be YYMMDD." };
  return {
    kind,
    gtin: gtinRaw,
    batch: batch || undefined,
    serial: serial || undefined,
    expiry: expiry || undefined,
  };
}

/** Parses "(01)...(10)..." bracketed element strings. */
function parseBracketed(input: string): Record<string, string> | null {
  const re = /\((\d{2,4})\)([^(]*)/g;
  const fields: Record<string, string> = {};
  let consumed = 0;
  for (const match of input.matchAll(re)) {
    if (match.index !== consumed) return null;
    fields[match[1]] = match[2];
    consumed = match.index + match[0].length;
  }
  return consumed === input.length && Object.keys(fields).length > 0 ? fields : null;
}

/** Parses GS1-128 raw data without brackets. Returns null if the data is not valid GS1 element data. */
function parseRawGs1(input: string): Record<string, string> | null {
  // Strip a symbology identifier such as ]C1 (GS1-128) or ]Q3 (GS1 QR).
  const data = input.replace(/^\][A-Za-z]\d/, "");
  const fields: Record<string, string> = {};
  let i = 0;

  while (i < data.length) {
    if (data[i] === GS) {
      i += 1;
      continue;
    }

    // Determine the AI at position i: try 4-digit weight AIs (310x etc.), then 3 and 2 digits.
    const four = data.slice(i, i + 4);
    let ai: string | null = null;
    if (/^3[123]\d\d$/.test(four)) ai = four;
    else if (VARIABLE_LENGTH.has(data.slice(i, i + 3)) || FIXED_LENGTH[data.slice(i, i + 3)]) ai = data.slice(i, i + 3);
    else if (FIXED_LENGTH[data.slice(i, i + 2)] || VARIABLE_LENGTH.has(data.slice(i, i + 2))) ai = data.slice(i, i + 2);
    if (!ai) return null;

    i += ai.length;
    if (ai.startsWith("31") || ai.startsWith("32")) {
      // Weight/dimension AIs are fixed at 6 characters.
      fields[ai] = data.slice(i, i + 6);
      i += 6;
    } else if (FIXED_LENGTH[ai] !== undefined) {
      const len = FIXED_LENGTH[ai];
      fields[ai] = data.slice(i, i + len);
      i += len;
    } else {
      const end = data.indexOf(GS, i);
      const stop = end === -1 ? data.length : end;
      fields[ai] = data.slice(i, stop);
      i = stop;
    }
  }

  return Object.keys(fields).length > 0 && fields["01"] !== undefined ? fields : null;
}

function parseDigitalLink(input: string): ParsedScan | null {
  const match = input.match(/\/01\/(\d{14})((?:\/[A-Za-z0-9]{1,4}\/[^/?#]*)*)(?:\?([^#]*))?/);
  if (!match) return null;

  const fields: Record<string, string> = { "01": match[1] };
  const segments = match[2].split("/").filter(Boolean);
  for (let i = 0; i + 1 < segments.length; i += 2) {
    const ai = segments[i];
    if (SUPPORTED_AIS.has(ai) || FIXED_LENGTH[ai] || VARIABLE_LENGTH.has(ai)) {
      fields[ai] = safeDecode(segments[i + 1]);
    }
  }
  if (match[3]) {
    for (const [ai, value] of new URLSearchParams(match[3])) {
      if (SUPPORTED_AIS.has(ai) && !fields[ai]) fields[ai] = safeDecode(value);
    }
  }
  return fromFields(fields, "digital-link");
}

/** Parses our public summary URL: https://host/summary/{gtin}?batch=...&serial=... */
function parseSummaryUrl(input: string): ParsedScan | null {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  const match = url.pathname.match(/\/summary\/([A-Za-z]{2}\d{11}|\d{8,14})\/?$/);
  if (!match) return null;

  const batch = url.searchParams.get("batch") ?? undefined;
  const serial = url.searchParams.get("serial") ?? undefined;
  const code = normalizeProductCode(match[1]);
  if (isLabelForgeCountryCode(code)) {
    return { kind: "gtin", gtin: code, batch: batch || undefined, serial: serial || undefined };
  }

  const fields: Record<string, string> = { "01": toGtin14(match[1]) };
  if (batch) fields["10"] = batch;
  if (serial) fields["21"] = serial;
  return fromFields(fields, "digital-link");
}

export function parseScan(raw: string): ParsedScan {
  const input = raw.trim();
  if (!input) return { kind: "unknown", error: "Nothing to check." };

  if (/^https?:\/\//i.test(input)) {
    const summary = parseSummaryUrl(input);
    if (summary) return summary;
  }

  if (/^https?:\/\//i.test(input) || input.includes("/01/")) {
    const parsed = parseDigitalLink(input);
    if (parsed) return parsed;
  }

  if (input.startsWith("(")) {
    const fields = parseBracketed(input);
    if (fields) return fromFields(fields);
    return { kind: "unknown", error: "Bracketed GS1 data is malformed." };
  }

  if (isLabelForgeCountryCode(input)) {
    return { kind: "gtin", gtin: normalizeProductCode(input) };
  }

  if (/^\d{8}$|^\d{12,14}$/.test(input)) {
    const err = gtinError(input);
    if (err) return { kind: "unknown", error: `This retail code is not valid: ${err}` };
    return { kind: "gtin", gtin: toGtin14(input) };
  }

  if (/^\][A-Za-z]\d/.test(input) || input.startsWith("01")) {
    const fields = parseRawGs1(input);
    if (fields) return fromFields(fields);
  }

  return { kind: "unknown", error: "This does not look like a GS1 or retail barcode." };
}
