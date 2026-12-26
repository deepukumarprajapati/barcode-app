import { readSession } from "@/lib/session";
import { db } from "@/lib/db";

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function GET() {
  const session = await readSession();
  if (!session?.companyId) return new Response("Unauthorized", { status: 401 });

  const products = await db.product.findMany({
    where: { companyId: session.companyId },
    orderBy: { name: "asc" },
  });
  const header = ["name", "brand", "sku", "gtin", "mrp", "net_quantity", "unit", "hsn_code", "category", "status", "country_of_origin", "food_mark", "ingredients", "allergens", "nutrition", "storage", "units_per_carton"];
  const rows = products.map((p) =>
    [p.name, p.brand, p.sku, p.gtin, p.mrp?.toString() ?? "", p.netQuantity, p.unit, p.hsnCode, p.category, p.status, p.countryOfOrigin, p.foodMark, p.ingredients, p.allergens, p.nutrition, p.storageInstructions, p.unitsPerCase]
      .map(csvCell)
      .join(","),
  );
  return new Response([header.join(","), ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="products.csv"',
    },
  });
}
