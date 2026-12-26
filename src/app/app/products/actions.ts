"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { planFor, productLimitError } from "@/lib/billing/plans";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { fieldErrors, formToObject, type FormState } from "@/lib/form";
import { ProductSchema, assertGtinAvailable, assignGtin } from "@/lib/products";

export async function saveProduct(_state: FormState, formData: FormData): Promise<FormState> {
  const { user, companyId } = await requireCompany();
  const raw = formToObject(formData);
  const id = raw.id;
  const parsed = ProductSchema.safeParse(raw);
  if (!parsed.success) return fieldErrors(parsed.error);
  const { prefixId, gtin: manualGtin, ...parsedData } = parsed.data;
  const data = {
    ...parsedData,
    brand: parsedData.brand ?? null,
    sku: parsedData.sku ?? null,
    netQuantity: parsedData.netQuantity ?? null,
    unit: parsedData.unit ?? null,
    hsnCode: parsedData.hsnCode ?? null,
    category: parsedData.category ?? null,
    description: parsedData.description ?? null,
    imageUrl: parsedData.imageUrl ?? null,
    countryOfOrigin: parsedData.countryOfOrigin ?? null,
    foodMark: parsedData.foodMark ?? null,
    ingredients: parsedData.ingredients ?? null,
    allergens: parsedData.allergens ?? null,
    nutrition: parsedData.nutrition ?? null,
    storageInstructions: parsedData.storageInstructions ?? null,
    unitsPerCase: parsedData.unitsPerCase ?? null,
    clientBrandId: parsedData.clientBrandId ?? null,
    mrp: parsedData.mrp ?? null,
  };

  if (!id && !manualGtin && !prefixId) {
    return { fieldErrors: { gtin: ["Enter a GTIN or choose a prefix to assign one automatically"] } };
  }

  let product;
  try {
    product = await db.$transaction(async (tx) => {
      if (data.clientBrandId) {
        const brand = await tx.clientBrand.findFirst({ where: { id: data.clientBrandId, companyId } });
        if (!brand) throw new Error("Client brand not found");
      }
      if (id) {
        const existing = await tx.product.findFirst({ where: { id, companyId } });
        if (!existing) throw new Error("Product not found");
        const nextMrp = data.mrp;
        const prevMrp = existing.mrp ? Number(existing.mrp) : null;
        if (prevMrp !== nextMrp) {
          await tx.mrpChange.create({ data: { productId: id, oldMrp: existing.mrp, newMrp: nextMrp } });
        }
        return tx.product.update({
          where: { id },
          data,
        });
      }
      const company = await tx.company.findUniqueOrThrow({ where: { id: companyId } });
      const limitError = productLimitError(planFor(company), await tx.product.count({ where: { companyId } }));
      if (limitError) throw new Error(limitError);
      let gtin = manualGtin;
      if (gtin) {
        await assertGtinAvailable(tx, companyId, gtin);
      } else {
        gtin = await assignGtin(tx, companyId, prefixId!);
      }
      return tx.product.create({
        data: { ...data, gtin, companyId, prefixId: manualGtin ? null : prefixId },
      });
    });
  } catch (e) {
    return { error: (e as Error).message };
  }

  await audit({
    companyId,
    userId: user.id,
    action: id ? "product.update" : "product.create",
    entity: "product",
    entityId: product.id,
    meta: { gtin: product.gtin },
  });
  revalidatePath("/app/products");
  if (!id) redirect(`/app/products/${product.id}`);
  return { success: "Product saved" };
}

export async function setProductStatus(formData: FormData) {
  const { user, companyId } = await requireCompany();
  const id = String(formData.get("id"));
  const status = formData.get("status") === "DISCONTINUED" ? "DISCONTINUED" : "ACTIVE";
  const product = await db.product.findFirst({ where: { id, companyId } });
  if (!product) return;
  await db.product.update({ where: { id }, data: { status } });
  await audit({
    companyId,
    userId: user.id,
    action: status === "DISCONTINUED" ? "product.discontinue" : "product.restore",
    entity: "product",
    entityId: id,
    meta: { gtin: product.gtin },
  });
  revalidatePath("/app/products");
  revalidatePath(`/app/products/${id}`);
}

export async function setBatchRecalled(formData: FormData) {
  const { user, companyId } = await requireCompany();
  const id = String(formData.get("id"));
  const recalled = formData.get("recalled") === "true";
  const batch = await db.batch.findFirst({ where: { id, product: { companyId } } });
  if (!batch) return;
  await db.batch.update({ where: { id }, data: { recalled } });
  await audit({
    companyId,
    userId: user.id,
    action: recalled ? "batch.recall" : "batch.restore",
    entity: "batch",
    entityId: id,
    meta: { batchNo: batch.batchNo },
  });
  revalidatePath(`/app/products/${batch.productId}`);
}

export async function recallSerial(_state: FormState, formData: FormData): Promise<FormState> {
  const { user, companyId } = await requireCompany();
  const productId = String(formData.get("productId") ?? "");
  const serial = String(formData.get("serial") ?? "").trim().toUpperCase();
  if (!serial) return { error: "Enter a serial number" };
  const product = await db.product.findFirst({ where: { id: productId, companyId } });
  if (!product) return { error: "Product not found" };
  const result = await db.barcode.updateMany({
    where: { companyId, productId, serial },
    data: { recalled: true },
  });
  if (result.count === 0) return { error: "That serial number was not printed for this product" };
  await audit({ companyId, userId: user.id, action: "serial.recall", entity: "barcode", meta: { serial, gtin: product.gtin } });
  revalidatePath(`/app/products/${productId}`);
  return { success: `Serial ${serial} is now marked recalled` };
}

export async function duplicateProduct(formData: FormData) {
  const { user, companyId } = await requireCompany();
  const id = String(formData.get("id") ?? "");
  const source = await db.product.findFirst({ where: { id, companyId } });
  if (!source) return;

  const company = await db.company.findUniqueOrThrow({ where: { id: companyId } });
  const limitError = productLimitError(planFor(company), await db.product.count({ where: { companyId } }));
  if (limitError) return;

  const prefix = source.prefixId
    ? await db.gs1Prefix.findFirst({ where: { id: source.prefixId, companyId } })
    : await db.gs1Prefix.findFirst({ where: { companyId }, orderBy: { createdAt: "asc" } });
  if (!prefix) return;

  const created = await db.$transaction(async (tx) => {
    const gtin = await assignGtin(tx, companyId, prefix.id);
    return tx.product.create({
      data: {
        companyId,
        prefixId: prefix.id,
        gtin,
        name: `${source.name} copy`.slice(0, 200),
        brand: source.brand,
        sku: source.sku ? `${source.sku}-COPY`.slice(0, 60) : null,
        mrp: source.mrp,
        netQuantity: source.netQuantity,
        unit: source.unit,
        hsnCode: source.hsnCode,
        category: source.category,
        description: source.description,
        imageUrl: source.imageUrl,
        countryOfOrigin: source.countryOfOrigin,
        foodMark: source.foodMark,
        ingredients: source.ingredients,
        allergens: source.allergens,
        nutrition: source.nutrition,
        storageInstructions: source.storageInstructions,
        unitsPerCase: source.unitsPerCase,
        clientBrandId: source.clientBrandId,
      },
    });
  });

  await audit({
    companyId,
    userId: user.id,
    action: "product.create",
    entity: "product",
    entityId: created.id,
    meta: { gtin: created.gtin, copiedFrom: source.gtin },
  });
  revalidatePath("/app/products");
  redirect(`/app/products/${created.id}`);
}

export async function deleteProduct(formData: FormData) {
  const { user, companyId } = await requireCompany();
  const id = String(formData.get("id"));
  const product = await db.product.findFirst({ where: { id, companyId } });
  if (!product) return;
  await db.product.delete({ where: { id } });
  await audit({ companyId, userId: user.id, action: "product.delete", entity: "product", entityId: id, meta: { gtin: product.gtin } });
  revalidatePath("/app/products");
  redirect("/app/products");
}

const BatchSchema = z
  .object({
    productId: z.string(),
    batchNo: z
      .string()
      .min(1, "Enter a batch number")
      .max(20, "Max 20 characters")
      .regex(/^[!"%&'*+,\-./0-9:;<=>?A-Z_a-z]+$/, "Use letters, digits and - . / only"),
    mfgDate: z.coerce.date().optional(),
    expiry: z.coerce.date().optional(),
    quantity: z.coerce.number().int().min(0).optional(),
  })
  .refine((b) => !b.mfgDate || !b.expiry || b.expiry > b.mfgDate, {
    message: "Expiry must be after the manufacturing date",
    path: ["expiry"],
  });

export async function addBatch(_state: FormState, formData: FormData): Promise<FormState> {
  const { user, companyId } = await requireCompany();
  const parsed = BatchSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { productId, ...data } = parsed.data;

  const product = await db.product.findFirst({ where: { id: productId, companyId } });
  if (!product) return { error: "Product not found" };
  if (await db.batch.findUnique({ where: { productId_batchNo: { productId, batchNo: data.batchNo } } })) {
    return { fieldErrors: { batchNo: ["This batch number already exists"] } };
  }

  const batch = await db.batch.create({ data: { productId, ...data } });
  await audit({ companyId, userId: user.id, action: "batch.create", entity: "batch", entityId: batch.id, meta: { batchNo: batch.batchNo } });
  revalidatePath(`/app/products/${productId}`);
  return { success: `Batch ${batch.batchNo} added` };
}

export async function deleteBatch(formData: FormData) {
  const { user, companyId } = await requireCompany();
  const id = String(formData.get("id"));
  const batch = await db.batch.findFirst({ where: { id, product: { companyId } } });
  if (!batch) return;
  await db.batch.delete({ where: { id } });
  await audit({ companyId, userId: user.id, action: "batch.delete", entity: "batch", entityId: id, meta: { batchNo: batch.batchNo } });
  revalidatePath(`/app/products/${batch.productId}`);
}
