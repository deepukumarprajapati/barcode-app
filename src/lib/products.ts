import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { buildGtin13, gtinError, gtinLookupKeys, isLabelForgeGtin, isStoreLocalGtin, prefixCapacity, toGtin14 } from "./barcode/gtin";

export const ProductSchema = z.object({
  name: z.string().min(2, "Enter the product name").max(200),
  brand: z.string().max(100).optional(),
  sku: z.string().max(60).optional(),
  gtin: z
    .string()
    .transform((v) => v.trim().toUpperCase())
    .superRefine((v, ctx) => {
      const err = gtinError(v);
      if (err) ctx.addIssue({ code: "custom", message: err });
    })
    .optional(),
  prefixId: z.string().optional(),
  mrp: z.coerce.number().min(0, "MRP cannot be negative").max(99999999).optional(),
  netQuantity: z.string().max(40).optional(),
  unit: z.string().max(20).optional(),
  hsnCode: z.string().regex(/^\d{4,8}$/, "HSN code is 4 to 8 digits").optional(),
  category: z.string().max(80).optional(),
  description: z.string().max(2000).optional(),
  imageUrl: z
    .string()
    .refine((v) => v.startsWith("/api/uploads/") || /^https?:\/\//.test(v), "Enter an image URL or upload an image")
    .optional(),
  countryOfOrigin: z.string().max(60).optional(),
  foodMark: z.enum(["VEG", "NON_VEG", "EGG"]).optional(),
  nameHi: z.string().max(200).optional(),
  ingredients: z.string().max(2000).optional(),
  allergens: z.string().max(500).optional(),
  nutrition: z.string().max(2000).optional(),
  storageInstructions: z.string().max(500).optional(),
  unitsPerCase: z.coerce.number().int().min(1).max(100000).optional(),
  clientBrandId: z.string().optional(),
});

export type ProductInput = z.infer<typeof ProductSchema>;

/** Reserves the next unused GTIN-13 under a prefix. Must run inside a transaction. */
export async function assignGtin(tx: Prisma.TransactionClient, companyId: string, prefixId: string): Promise<string> {
  const prefix = await tx.gs1Prefix.findFirst({ where: { id: prefixId, companyId } });
  if (!prefix) throw new Error("Prefix not found");
  const capacity = prefixCapacity(prefix.prefix);

  for (let attempt = 0; attempt < 1000; attempt++) {
    const updated = await tx.gs1Prefix.update({
      where: { id: prefix.id },
      data: { nextItemRef: { increment: 1 } },
    });
    const itemRef = updated.nextItemRef - 1;
    if (itemRef >= capacity) throw new Error(`Prefix ${prefix.prefix} has no GTINs left`);
    const gtin = buildGtin13(prefix.prefix, itemRef);
    const taken = await tx.product.findFirst({
      where: {
        gtin: { in: gtinLookupKeys(gtin) },
        ...(!isStoreLocalGtin(gtin) ? {} : { companyId }),
      },
    });
    if (!taken) return gtin;
  }
  throw new Error("Could not find a free GTIN");
}

/** Rejects a GTIN already used elsewhere, or one that starts with another company's GS1 prefix. */
export async function assertGtinAvailable(
  tx: Prisma.TransactionClient,
  companyId: string,
  gtin: string,
  ignoreProductId?: string,
) {
  const keys = gtinLookupKeys(gtin);
  const existing = await tx.product.findFirst({
    where: { gtin: { in: keys }, ...(ignoreProductId ? { id: { not: ignoreProductId } } : {}) },
    select: { companyId: true },
  });
  if (existing?.companyId === companyId) throw new Error(`GTIN ${gtin} is already used by another product`);
  if (existing && !isStoreLocalGtin(gtin)) {
    throw new Error(`GTIN ${gtin} is already registered by another company`);
  }

  if (isLabelForgeGtin(gtin)) {
    if (existing) throw new Error(`GTIN ${gtin} is already registered by another company`);
    return;
  }

  if (isStoreLocalGtin(gtin)) return;

  const thirteen = toGtin14(gtin).length === 14 ? toGtin14(gtin).slice(1) : gtin;
  const prefixes = await tx.gs1Prefix.findMany({ where: { kind: "GS1" }, select: { companyId: true, prefix: true } });
  const owner = prefixes
    .filter((p) => thirteen.startsWith(p.prefix) || gtin.startsWith(p.prefix))
    .sort((a, b) => b.prefix.length - a.prefix.length)[0];
  if (owner && owner.companyId !== companyId) {
    throw new Error(`GTIN ${gtin} starts with another company's GS1 prefix`);
  }
  const own = prefixes.filter((p) => p.companyId === companyId);
  if (own.length > 0 && !own.some((p) => thirteen.startsWith(p.prefix) || gtin.startsWith(p.prefix))) {
    throw new Error(`GTIN ${gtin} does not start with your GS1 prefix`);
  }
}
