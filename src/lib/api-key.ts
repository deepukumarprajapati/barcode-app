import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function newApiKey(): { key: string; prefix: string; keyHash: string } {
  const key = `lf_${randomBytes(24).toString("hex")}`;
  return { key, prefix: key.slice(0, 10), keyHash: hashApiKey(key) };
}

export async function companyFromApiKey(request: Request): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  const key = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!key.startsWith("lf_")) return null;
  const row = await db.apiKey.findUnique({ where: { keyHash: hashApiKey(key) } });
  if (!row) return null;
  await db.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return row.companyId;
}
