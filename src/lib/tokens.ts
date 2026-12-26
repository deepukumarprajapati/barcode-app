import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getConfig } from "@/lib/config";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Creates a random URL-safe token. Store only the hash; send the raw token to the user. */
export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function isPast(date: Date): boolean {
  return date.getTime() < Date.now();
}

export function appUrl(): string {
  return getConfig().appUrl;
}
