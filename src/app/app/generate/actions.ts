"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { getSymbology, normalizeData } from "@/lib/barcode/symbologies";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";

export async function saveBarcode(symbology: string, data: string): Promise<{ error?: string; success?: string }> {
  const { user, companyId } = await requireCompany();
  const sym = getSymbology(symbology);
  if (!sym) return { error: "Unknown barcode type" };
  const result = normalizeData(sym.id, data);
  if (!result.ok) return { error: result.errors.join(", ") };

  const barcode = await db.barcode.create({
    data: { companyId, symbology: sym.id, data: result.data, createdById: user.id },
  });
  await audit({ companyId, userId: user.id, action: "barcode.save", entity: "barcode", entityId: barcode.id });
  revalidatePath("/app/history");
  return { success: "Saved to history" };
}
