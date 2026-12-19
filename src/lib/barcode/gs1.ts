import { gtinError, isDigits } from "./gtin";

export type AiFormat =
  | { type: "numeric"; length: number }
  | { type: "alphanumeric"; max: number }
  | { type: "date" }
  | { type: "decimal"; length: number };

export interface AiDefinition {
  ai: string;
  title: string;
  format: AiFormat;
}

export const AI_DEFINITIONS: AiDefinition[] = [
  { ai: "00", title: "SSCC (shipping container code)", format: { type: "numeric", length: 18 } },
  { ai: "01", title: "GTIN", format: { type: "numeric", length: 14 } },
  { ai: "02", title: "GTIN of contained items", format: { type: "numeric", length: 14 } },
  { ai: "10", title: "Batch / lot number", format: { type: "alphanumeric", max: 20 } },
  { ai: "11", title: "Production date", format: { type: "date" } },
  { ai: "13", title: "Packaging date", format: { type: "date" } },
  { ai: "15", title: "Best before date", format: { type: "date" } },
  { ai: "17", title: "Expiry date", format: { type: "date" } },
  { ai: "21", title: "Serial number", format: { type: "alphanumeric", max: 20 } },
  { ai: "30", title: "Variable count", format: { type: "alphanumeric", max: 8 } },
  { ai: "37", title: "Count of trade items", format: { type: "alphanumeric", max: 8 } },
  { ai: "240", title: "Additional product ID", format: { type: "alphanumeric", max: 30 } },
  { ai: "241", title: "Customer part number", format: { type: "alphanumeric", max: 30 } },
  { ai: "3100", title: "Net weight, kg (no decimals)", format: { type: "decimal", length: 6 } },
  { ai: "3102", title: "Net weight, kg (2 decimals)", format: { type: "decimal", length: 6 } },
  { ai: "3103", title: "Net weight, kg (3 decimals)", format: { type: "decimal", length: 6 } },
  { ai: "400", title: "Customer purchase order", format: { type: "alphanumeric", max: 30 } },
  { ai: "410", title: "Ship to GLN", format: { type: "numeric", length: 13 } },
  { ai: "422", title: "Country of origin (ISO numeric, India = 356)", format: { type: "numeric", length: 3 } },
];

const AI_MAP = new Map(AI_DEFINITIONS.map((d) => [d.ai, d]));

export function getAi(ai: string): AiDefinition | undefined {
  return AI_MAP.get(ai);
}

export function isFixedLength(def: AiDefinition): boolean {
  return def.format.type !== "alphanumeric";
}

/** GS1 AI encodable character set 82, excluding parentheses which delimit AIs in bracketed syntax. */
const CSET82 = /^[!"%&'*+,\-./0-9:;<=>?A-Z_a-z]*$/;

export function isValidYymmdd(value: string): boolean {
  if (!/^\d{6}$/.test(value)) return false;
  const month = Number(value.slice(2, 4));
  const day = Number(value.slice(4, 6));
  if (month < 1 || month > 12) return false;
  if (day === 0) return true;
  const year = 2000 + Number(value.slice(0, 2));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

export function toYymmdd(date: Date): string {
  const yy = String(date.getUTCFullYear() % 100).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return yy + mm + dd;
}

export function validateAiValue(ai: string, value: string): string | null {
  const def = getAi(ai);
  if (!def) return `Unsupported AI (${ai})`;
  if (!value) return `${def.title} is required`;
  const f = def.format;
  switch (f.type) {
    case "numeric":
      if (!isDigits(value) || value.length !== f.length) {
        return `${def.title} must be exactly ${f.length} digits`;
      }
      if (ai === "01" || ai === "02") {
        const err = gtinError(value);
        if (err) return `${def.title}: ${err}`;
      }
      return null;
    case "decimal":
      if (!isDigits(value) || value.length !== f.length) {
        return `${def.title} must be exactly ${f.length} digits`;
      }
      return null;
    case "date":
      return isValidYymmdd(value) ? null : `${def.title} must be a valid date in YYMMDD format`;
    case "alphanumeric":
      if (value.length > f.max) return `${def.title} must be at most ${f.max} characters`;
      if (!CSET82.test(value)) {
        return `${def.title} contains characters not allowed in GS1 barcodes`;
      }
      return null;
  }
}

export interface AiField {
  ai: string;
  value: string;
}

export function validateAiFields(fields: AiField[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const { ai, value } of fields) {
    if (seen.has(ai)) errors.push(`AI (${ai}) is used more than once`);
    seen.add(ai);
    const err = validateAiValue(ai, value);
    if (err) errors.push(err);
  }
  if (fields.length === 0) errors.push("Add at least one Application Identifier");
  if (seen.has("01") && seen.has("02")) errors.push("AI (01) and (02) cannot be used together");
  return errors;
}

/**
 * Builds the bracketed element string, e.g. (01)09506000134352(17)261231(10)ABC.
 * Fixed-length AIs are placed first so fewer FNC1 separators are needed.
 */
export function buildElementString(fields: AiField[]): string {
  const sorted = [...fields].sort((a, b) => {
    const fa = isFixedLength(getAi(a.ai)!) ? 0 : 1;
    const fb = isFixedLength(getAi(b.ai)!) ? 0 : 1;
    return fa - fb;
  });
  return sorted.map((f) => `(${f.ai})${f.value}`).join("");
}

export function parseElementString(input: string): AiField[] {
  const fields: AiField[] = [];
  const re = /\((\d{2,4})\)([^(]*)/g;
  let consumed = 0;
  for (const match of input.matchAll(re)) {
    if (match.index !== consumed) throw new Error("Element string must use (AI)value syntax");
    fields.push({ ai: match[1], value: match[2] });
    consumed = match.index + match[0].length;
  }
  if (consumed !== input.length || fields.length === 0) {
    throw new Error("Element string must use (AI)value syntax");
  }
  return fields;
}

/** GS1 Digital Link URI: https://example.com/01/{gtin14}/10/{batch}/21/{serial}?17={expiry} */
export function buildDigitalLink(
  baseUrl: string,
  gtin14: string,
  opts: { batch?: string; serial?: string; expiry?: string } = {},
): string {
  let path = `/01/${gtin14}`;
  if (opts.batch) path += `/10/${encodeURIComponent(opts.batch)}`;
  if (opts.serial) path += `/21/${encodeURIComponent(opts.serial)}`;
  const query = opts.expiry ? `?17=${opts.expiry}` : "";
  return baseUrl.replace(/\/$/, "") + path + query;
}
