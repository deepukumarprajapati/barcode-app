import { db } from "@/lib/db";

export async function nextInvoiceNo(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await db.payment.count({ where: { invoiceNo: { not: null } } });
  return `LF-${year}-${String(count + 1).padStart(4, "0")}`;
}
