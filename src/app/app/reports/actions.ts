"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";

export async function setReportStatus(formData: FormData) {
  const { user, companyId } = await requireCompany();
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status") === "OPEN" ? "OPEN" : "REVIEWED";
  const report = await db.productReport.findFirst({ where: { id, companyId } });
  if (!report) return;
  await db.productReport.update({ where: { id }, data: { status } });
  await audit({ companyId, userId: user.id, action: "report.update", entity: "productReport", entityId: id, meta: { status } });
  revalidatePath("/app/reports");
  revalidatePath("/app");
}
