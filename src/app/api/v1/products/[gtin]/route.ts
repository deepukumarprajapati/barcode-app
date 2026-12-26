import { companyFromApiKey } from "@/lib/api-key";
import { toDisplayGtin, toGtin14 } from "@/lib/barcode/gtin";
import { isProductLookupCode } from "@/lib/barcode/labelforge-code";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/seo";

export async function GET(request: Request, context: { params: Promise<{ gtin: string }> }) {
  const companyId = await companyFromApiKey(request);
  if (!companyId) return Response.json({ error: "Send a valid API key" }, { status: 401 });
  const { gtin } = await context.params;
  if (!isProductLookupCode(gtin)) return Response.json({ error: "Enter a GTIN or a LabelForge country code" }, { status: 400 });
  const gtin14 = toGtin14(gtin);
  const product = await db.product.findFirst({
    where: { companyId, gtin: { in: [gtin, gtin.toUpperCase(), gtin14, toDisplayGtin(gtin14)] } },
  });
  if (!product) return Response.json({ error: "Product not found" }, { status: 404 });
  return Response.json({
    gtin: product.gtin,
    gtin14,
    name: product.name,
    brand: product.brand,
    sku: product.sku,
    mrp: product.mrp ? Number(product.mrp) : null,
    netQuantity: product.netQuantity,
    unit: product.unit,
    status: product.status,
    ingredients: product.ingredients,
    allergens: product.allergens,
    nutrition: product.nutrition,
    storageInstructions: product.storageInstructions,
    countryOfOrigin: product.countryOfOrigin,
    foodMark: product.foodMark,
    summaryUrl: `${siteUrl()}/summary/${gtin14}`,
  });
}
