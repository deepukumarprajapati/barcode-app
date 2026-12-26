import { companyFromApiKey } from "@/lib/api-key";
import { db } from "@/lib/db";
import { toGtin14 } from "@/lib/barcode/gtin";
import { siteUrl } from "@/lib/seo";

export async function GET(request: Request) {
  const companyId = await companyFromApiKey(request);
  if (!companyId) return Response.json({ error: "Send a valid API key" }, { status: 401 });
  const products = await db.product.findMany({
    where: { companyId },
    orderBy: { name: "asc" },
    take: 500,
  });
  return Response.json({
    products: products.map((p) => ({
      gtin: p.gtin,
      gtin14: toGtin14(p.gtin),
      name: p.name,
      brand: p.brand,
      sku: p.sku,
      mrp: p.mrp ? Number(p.mrp) : null,
      netQuantity: p.netQuantity,
      unit: p.unit,
      status: p.status,
      ingredients: p.ingredients,
      allergens: p.allergens,
      nutrition: p.nutrition,
      storageInstructions: p.storageInstructions,
      countryOfOrigin: p.countryOfOrigin,
      foodMark: p.foodMark,
      summaryUrl: `${siteUrl()}/summary/${toGtin14(p.gtin)}`,
    })),
  });
}
