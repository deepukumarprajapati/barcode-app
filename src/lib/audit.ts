import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

export async function audit(entry: {
  companyId: string | null;
  userId: string | null;
  action: string;
  entity: string;
  entityId?: string;
  meta?: Prisma.InputJsonValue;
}) {
  await db.auditLog.create({ data: entry });
}
