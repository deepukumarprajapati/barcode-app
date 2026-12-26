import { cacheLife } from "next/cache";
import { gtinLookupKeys, toDisplayGtin, toGtin14 } from "@/lib/barcode/gtin";

const SOURCES = [
  { name: "Open Food Facts", host: "world.openfoodfacts.org", productPath: "https://world.openfoodfacts.org/product" },
  { name: "Open Beauty Facts", host: "world.openbeautyfacts.org", productPath: "https://world.openbeautyfacts.org/product" },
  { name: "Open Pet Food Facts", host: "world.openpetfoodfacts.org", productPath: "https://world.openpetfoodfacts.org/product" },
  { name: "Open Products Facts", host: "world.openproductsfacts.org", productPath: "https://world.openproductsfacts.org/product" },
] as const;

const IMAGE_HOSTS = [
  "images.openfoodfacts.org",
  "images.openbeautyfacts.org",
  "images.openpetfoodfacts.org",
  "images.openproductsfacts.org",
  "static.openfoodfacts.org",
];

export type PublicCatalogProduct = {
  gtin: string;
  name: string;
  brand: string | null;
  quantity: string | null;
  category: string | null;
  imageUrl: string | null;
  ingredients: string | null;
  countries: string | null;
  labels: string | null;
  sourceName: string;
  sourceUrl: string;
};

type OpenFactsResponse = {
  status?: number;
  code?: string;
  product?: {
    code?: string;
    product_name?: string;
    product_name_en?: string;
    generic_name?: string;
    brands?: string;
    quantity?: string;
    categories?: string;
    image_front_url?: string;
    image_url?: string;
    ingredients_text?: string;
    ingredients_text_en?: string;
    countries?: string;
    labels?: string;
  };
};

function clean(value: string | undefined): string | null {
  const text = value?.replace(/\s+/g, " ").trim();
  return text ? text : null;
}

function safeImageUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (!IMAGE_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function mapOpenFactsProduct(
  payload: OpenFactsResponse,
  source: { name: string; productPath: string },
  fallbackGtin: string,
): PublicCatalogProduct | null {
  if (payload.status !== 1 || !payload.product) return null;
  const product = payload.product;
  const name = clean(product.product_name) ?? clean(product.product_name_en) ?? clean(product.generic_name);
  if (!name) return null;

  const gtin = clean(payload.code) ?? clean(product.code) ?? fallbackGtin;
  return {
    gtin,
    name,
    brand: clean(product.brands),
    quantity: clean(product.quantity),
    category: clean(product.categories),
    imageUrl: safeImageUrl(product.image_front_url) ?? safeImageUrl(product.image_url),
    ingredients: clean(product.ingredients_text_en) ?? clean(product.ingredients_text),
    countries: clean(product.countries),
    labels: clean(product.labels),
    sourceName: source.name,
    sourceUrl: `${source.productPath}/${encodeURIComponent(gtin)}`,
  };
}

async function fetchSource(code: string, source: (typeof SOURCES)[number]): Promise<PublicCatalogProduct | null> {
  const url = `https://${source.host}/api/v2/product/${encodeURIComponent(code)}.json`;
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "LabelForge/1.0 (public barcode lookup)",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as OpenFactsResponse;
    return mapOpenFactsProduct(payload, source, code);
  } catch {
    return null;
  }
}

function lookupCodes(gtin: string): string[] {
  const gtin14 = toGtin14(gtin);
  return [...new Set([toDisplayGtin(gtin14), gtin, ...gtinLookupKeys(gtin)])];
}

/** Looks up a barcode that is not registered in LabelForge, using public product catalogs. */
export async function lookupPublicBarcode(gtin: string): Promise<PublicCatalogProduct | null> {
  "use cache";
  cacheLife("days");

  if (!/^\d{8,14}$/.test(gtin)) return null;

  for (const code of lookupCodes(gtin)) {
    const matches = await Promise.all(SOURCES.map((source) => fetchSource(code, source)));
    const found = matches.find((item) => item !== null);
    if (found) return found;
  }
  return null;
}
