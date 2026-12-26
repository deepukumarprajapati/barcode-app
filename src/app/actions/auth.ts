"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { fieldErrors, formToObject, type FormState } from "@/lib/form";
import { isCountryCode } from "@/lib/countries";
import { createSession, deleteSession, readSession } from "@/lib/session";

const SignupSchema = z.object({
  name: z.string().min(2, "Enter your name").max(80),
  companyName: z.string().min(2, "Enter your company name").max(120),
  countryCode: z.string().refine(isCountryCode, "Choose a country"),
  email: z.email("Enter a valid email").transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .regex(/[a-zA-Z]/, "Include a letter")
    .regex(/\d/, "Include a number"),
  consent: z.literal("on", { error: "You must accept the privacy policy to continue" }),
});

export async function signup(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = SignupSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { name, companyName, countryCode, email, password } = parsed.data;

  if (await db.user.findUnique({ where: { email } })) {
    return { fieldErrors: { email: ["An account with this email already exists"] } };
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await db.$transaction(async (tx) => {
    const company = await tx.company.create({ data: { name: companyName, countryCode, email } });
    return tx.user.create({
      data: { name, email, passwordHash, role: "OWNER", companyId: company.id, consentAt: new Date() },
    });
  });

  await audit({ companyId: user.companyId, userId: user.id, action: "signup", entity: "user", entityId: user.id });
  await createSession({ userId: user.id, role: user.role, companyId: user.companyId });
  redirect("/app/settings?welcome=1");
}

const LoginSchema = z.object({
  email: z.email("Enter a valid email").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Enter your password"),
  next: z.string().optional(),
});

const failedLogins = new Map<string, { count: number; until: number }>();

export async function login(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = LoginSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { email, password, next } = parsed.data;

  const lock = failedLogins.get(email);
  if (lock && lock.count >= 5 && lock.until > Date.now()) {
    return { error: "Too many attempts. Try again in a few minutes." };
  }

  const user = await db.user.findUnique({ where: { email } });
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !ok) {
    const count = (lock && lock.until > Date.now() ? lock.count : 0) + 1;
    failedLogins.set(email, { count, until: Date.now() + 10 * 60 * 1000 });
    return { error: "Incorrect email or password" };
  }
  failedLogins.delete(email);

  if (user.companyId) {
    const company = await db.company.findUnique({ where: { id: user.companyId }, select: { suspendedAt: true } });
    if (company?.suspendedAt) {
      return { error: "This account is suspended. Contact support if you need it restored." };
    }
  }

  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit({ companyId: user.companyId, userId: user.id, action: "login", entity: "user", entityId: user.id });
  await createSession({ userId: user.id, role: user.role, companyId: user.companyId });

  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  redirect(safeNext ?? (user.role === "ADMIN" ? "/admin" : "/app"));
}

export async function logout() {
  const session = await readSession();
  if (session) {
    await audit({ companyId: session.companyId, userId: session.userId, action: "logout", entity: "user" });
  }
  await deleteSession();
  redirect("/login");
}
