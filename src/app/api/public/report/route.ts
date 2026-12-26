import { headers } from "next/headers";
import { z } from "zod";
import { toDisplayGtin, toGtin14 } from "@/lib/barcode/gtin";
import { isProductLookupCode } from "@/lib/barcode/labelforge-code";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/geo";
import { allowPublicWrite } from "@/lib/rate-limit";

const Schema = z.object({
  gtin: z.string().refine(isProductLookupCode, "Enter a valid barcode"),
  reason: z.enum(["fake", "expired", "damaged", "wrong"]),
  details: z.string().max(500).optional(),
  contact: z.string().max(80).optional(),
});

export async function POST(request: Request) {
  const ip = clientIp(await headers()) ?? "unknown";
  if (!allowPublicWrite(`report:${ip}`)) {
    return Response.json({ error: "Too many reports from this network. Try again later." }, { status: 429 });
  }
  const parsed = Schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Choose a reason for the report" }, { status: 400 });
  const { gtin, reason, details, contact } = parsed.data;
  const gtin14 = toGtin14(gtin);
  const product = await db.product.findFirst({
    where: { gtin: { in: [gtin, gtin.toUpperCase(), gtin14, toDisplayGtin(gtin14)] } },
    orderBy: { createdAt: "asc" },
    select: { id: true, companyId: true, gtin: true },
  });
  if (!product) return Response.json({ error: "Product not found" }, { status: 404 });
  await db.productReport.create({
    data: {
      companyId: product.companyId,
      productId: product.id,
      gtin: product.gtin,
      reason,
      details: details || null,
      contact: contact || null,
    },
  });
  return Response.json({ ok: true });
}
