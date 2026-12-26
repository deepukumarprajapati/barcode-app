"use server";

import Papa from "papaparse";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { buildGtin13, prefixCapacity } from "@/lib/barcode/gtin";
import { planFor, productLimitError } from "@/lib/billing/plans";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { ProductSchema, assertGtinAvailable, type ProductInput } from "@/lib/products";
import { gtinLookupKeys, isStoreLocalGtin } from "@/lib/barcode/gtin";

const MAX_ROWS = 5000;

const HEADER_ALIASES: Record<string, string> = {
  product_name: "name",
  product: "name",
  item_code: "sku",
  ean: "gtin",
  barcode: "gtin",
  net_quantity: "netQuantity",
  net_qty: "netQuantity",
  hsn: "hsnCode",
  hsn_code: "hsnCode",
  image_url: "imageUrl",
  country_of_origin: "countryOfOrigin",
  food_mark: "foodMark",
  name_hi: "nameHi",
  hindi_name: "nameHi",
  storage: "storageInstructions",
  storage_instructions: "storageInstructions",
  units_per_case: "unitsPerCase",
  units_per_carton: "unitsPerCase",
};

export interface ImportState {
  created?: number;
  errors?: string[];
}

export async function importProducts(_state: ImportState | undefined, formData: FormData): Promise<ImportState> {
  const { user, companyId } = await requireCompany();
  const company = await db.company.findUniqueOrThrow({ where: { id: companyId } });
  const plan = planFor(company);
  if (!plan.bulkImport) {
    return { errors: [`Bulk CSV import is included in the Business plan. Upgrade on the Billing page.`] };
  }
  const file = formData.get("file");
  const prefixId = String(formData.get("prefixId") ?? "") || null;
  if (!(file instanceof File) || file.size === 0) return { errors: ["Choose a CSV file"] };
  if (file.size > 5 * 1024 * 1024) return { errors: ["File is larger than 5 MB"] };

  const csv = Papa.parse<Record<string, string>>(await file.text(), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => {
      const key = h.trim().toLowerCase().replace(/[\s-]+/g, "_");
      return HEADER_ALIASES[key] ?? key;
    },
  });
  if (csv.errors.length) return { errors: csv.errors.slice(0, 10).map((e) => `Row ${(e.row ?? 0) + 2}: ${e.message}`) };
  if (csv.data.length === 0) return { errors: ["The file has no rows"] };
  if (csv.data.length > MAX_ROWS) return { errors: [`Maximum ${MAX_ROWS} rows per import`] };
  if (!csv.meta.fields?.includes("name")) return { errors: ["The file needs a 'name' column"] };

  const rows: ProductInput[] = [];
  const errors: string[] = [];
  const seenGtins = new Set<string>();
  for (const [i, raw] of csv.data.entries()) {
    const clean = Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [k, typeof v === "string" && v.trim() !== "" ? v.trim() : undefined]),
    );
    const parsed = ProductSchema.safeParse(clean);
    if (!parsed.success) {
      errors.push(`Row ${i + 2}: ${parsed.error.issues.map((x) => `${String(x.path[0])} - ${x.message}`).join("; ")}`);
      continue;
    }
    if (parsed.data.gtin) {
      if (seenGtins.has(parsed.data.gtin)) errors.push(`Row ${i + 2}: GTIN ${parsed.data.gtin} appears twice in the file`);
      seenGtins.add(parsed.data.gtin);
    } else if (!prefixId) {
      errors.push(`Row ${i + 2}: no GTIN, and no prefix chosen to assign one`);
    }
    rows.push(parsed.data);
  }

  const existing = new Set(
    (await db.product.findMany({ where: { companyId }, select: { gtin: true } })).map((p) => p.gtin),
  );
  for (const gtin of seenGtins) if (existing.has(gtin)) errors.push(`GTIN ${gtin} already exists in your products`);
  const foreign = await db.product.findMany({
    where: { companyId: { not: companyId }, gtin: { in: [...seenGtins].flatMap((g) => gtinLookupKeys(g)) } },
    select: { gtin: true },
  });
  for (const row of foreign) {
    if (!isStoreLocalGtin(row.gtin)) errors.push(`GTIN ${row.gtin} is already registered by another company`);
  }
  if (errors.length) return { errors: errors.slice(0, 50) };

  try {
    await db.$transaction(async (tx) => {
      for (const gtin of seenGtins) await assertGtinAvailable(tx, companyId, gtin);
    });
  } catch (e) {
    return { errors: [(e as Error).message] };
  }

  const limitError = productLimitError(plan, await db.product.count({ where: { companyId } }), rows.length);
  if (limitError) return { errors: [limitError] };

  const created = await db.$transaction(
    async (tx) => {
      const needed = rows.filter((r) => !r.gtin).length;
      if (needed > 0) {
        const prefix = await tx.gs1Prefix.findFirst({ where: { id: prefixId!, companyId } });
        if (!prefix) throw new Error("Prefix not found");
        let ref = prefix.nextItemRef;
        const capacity = prefixCapacity(prefix.prefix);
        for (const row of rows) {
          if (row.gtin) continue;
          let gtin: string;
          do {
            if (ref >= capacity) throw new Error(`Prefix ${prefix.prefix} does not have ${needed} GTINs left`);
            gtin = buildGtin13(prefix.prefix, ref++);
          } while (existing.has(gtin) || seenGtins.has(gtin));
          row.gtin = gtin;
          row.prefixId = prefix.id;
        }
        await tx.gs1Prefix.update({ where: { id: prefix.id }, data: { nextItemRef: ref } });
      }
      for (const row of rows) await assertGtinAvailable(tx, companyId, row.gtin!);
      const result = await tx.product.createMany({
        data: rows.map((row) => {
          const fields = { ...row };
          const rowPrefix = fields.prefixId;
          const gtin = fields.gtin!;
          delete fields.prefixId;
          delete fields.gtin;
          delete fields.clientBrandId;
          return { ...fields, gtin, prefixId: rowPrefix ?? null, companyId };
        }),
      });
      return result.count;
    },
    { timeout: 120_000 },
  ).catch((e: Error) => e);

  if (created instanceof Error) return { errors: [created.message] };

  await audit({ companyId, userId: user.id, action: "bulk.import", entity: "product", meta: { count: created, file: file.name } });
  revalidatePath("/app/products");
  return { created };
}
