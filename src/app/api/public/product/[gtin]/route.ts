import { NextResponse } from "next/server";
import { toDisplayGtin, toGtin14 } from "@/lib/barcode/gtin";
import { isProductLookupCode } from "@/lib/barcode/labelforge-code";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/seo";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=60",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(_req: Request, context: { params: Promise<{ gtin: string }> }) {
  const { gtin } = await context.params;
  if (!isProductLookupCode(gtin)) {
    return NextResponse.json({ error: "Invalid barcode. Expected a GTIN or a LabelForge country code." }, { status: 400, headers: CORS_HEADERS });
  }

  const gtin14 = toGtin14(gtin);
  const displayGtin = toDisplayGtin(gtin14);

  const product = await db.product.findFirst({
    where: { status: "ACTIVE", gtin: { in: [gtin, gtin.toUpperCase(), gtin14, displayGtin] } },
    orderBy: { createdAt: "asc" },
    include: {
      company: { select: { name: true, gstin: true, fssaiNo: true, phone: true, email: true } },
      clientBrand: true,
    },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found for this barcode." }, { status: 404, headers: CORS_HEADERS });
  }

  return NextResponse.json(
    {
      gtin: product.gtin,
      gtin14: toGtin14(product.gtin),
      name: product.name,
      brand: product.brand,
      sku: product.sku,
      category: product.category,
      hsnCode: product.hsnCode,
      mrp: product.mrp ? Number(product.mrp) : null,
      currency: "INR",
      netQuantity: product.netQuantity,
      unit: product.unit,
      description: product.description,
      imageUrl: product.imageUrl,
      status: product.status,
      countryOfOrigin: product.countryOfOrigin,
      foodMark: product.foodMark,
      nameHi: product.nameHi,
      ingredients: product.ingredients,
      allergens: product.allergens,
      nutrition: product.nutrition,
      storageInstructions: product.storageInstructions,
      company: product.clientBrand
        ? {
            name: product.clientBrand.name,
            gstin: product.clientBrand.gstin,
            fssaiNo: product.clientBrand.fssaiNo,
            phone: product.clientBrand.phone,
            email: null,
          }
        : product.company,
      summaryUrl: `${siteUrl()}/summary/${toGtin14(product.gtin)}`,
    },
    { headers: CORS_HEADERS },
  );
}
