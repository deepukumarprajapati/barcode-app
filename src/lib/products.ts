import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { buildGtin13, gtinError, prefixCapacity } from "./barcode/gtin";

export const ProductSchema = z.object({
  name: z.string().min(2, "Enter the product name").max(200),
  brand: z.string().max(100).optional(),
  sku: z.string().max(60).optional(),
  gtin: z
    .string()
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
  imageUrl: z.url("Enter a valid image URL").optional(),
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
    const taken = await tx.product.findUnique({ where: { companyId_gtin: { companyId, gtin } } });
    if (!taken) return gtin;
  }
  throw new Error("Could not find a free GTIN");
}
