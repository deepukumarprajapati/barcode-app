import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { assignLabelForgeNumber, assignLabelForgeNumberWith, labelForgeUsage } from "@/lib/labelforge-allocate";

export async function nextLabelForgeNumber(countryCode: string) {
  return assignLabelForgeNumberWith(db, countryCode);
}

export async function nextLabelForgeNumberTx(tx: Prisma.TransactionClient, countryCode: string) {
  return assignLabelForgeNumber(tx, countryCode);
}

export async function getLabelForgeUsage(countryCode: string) {
  return labelForgeUsage(db, countryCode);
}
