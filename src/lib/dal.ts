import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "./db";
import { deleteSession, readSession } from "./session";

export const getCurrentUser = cache(async () => {
  const session = await readSession();
  if (!session) return null;
  return db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true, companyId: true, company: true },
  });
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Returns the signed-in user and their company id; every tenant query must filter by this id. */
export async function requireCompany() {
  const user = await requireUser();
  if (!user.companyId) redirect(user.role === "ADMIN" ? "/admin" : "/login");
  if (user.company?.suspendedAt) {
    await deleteSession();
    redirect("/login?suspended=1");
  }
  return { user, companyId: user.companyId };
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/app");
  return user;
}
