"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { fieldErrors, formToObject, type FormState } from "@/lib/form";
import { sendEmail } from "@/lib/email";
import { PasswordFormSchema } from "@/lib/passwords";
import { deleteSession } from "@/lib/session";
import { appUrl, hashToken, isPast, newToken } from "@/lib/tokens";

const RESET_MINUTES = 30;

const RequestSchema = z.object({
  email: z.email("Enter a valid email").transform((v) => v.toLowerCase()),
});

/** Always returns the same message, so the form cannot reveal which emails have accounts. */
export async function requestPasswordReset(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = RequestSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (user) {
    const { token, hash } = newToken();
    const expiresAt = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
    await db.$transaction([
      db.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
      db.passwordResetToken.create({ data: { userId: user.id, tokenHash: hash, expiresAt } }),
    ]);

    const resetUrl = `${appUrl()}/reset-password/${token}`;
    const delivery = await sendEmail({
      to: user.email,
      subject: "Reset your LabelForge password",
      text: `Hi ${user.name},\n\nUse this link to set a new password. It expires in ${RESET_MINUTES} minutes and can be used once:\n${resetUrl}\n\nIf you did not ask for this, ignore this email. Your password has not changed.`,
    });
    await audit({ companyId: user.companyId, userId: user.id, action: "password.reset.request", entity: "user", entityId: user.id });
    if (delivery.mode === "logged") {
      return { success: `Email is not configured yet. Use this reset link within ${RESET_MINUTES} minutes: ${resetUrl}` };
    }
  }

  return { success: "If an account exists for that email, we have sent a password reset link. It may take a few minutes to arrive." };
}

export async function resetPassword(_state: FormState, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const parsed = PasswordFormSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!record || record.usedAt || isPast(record.expiresAt)) {
    return { error: "This reset link has expired or was already used. Request a new one." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  await db.$transaction([
    db.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    db.passwordResetToken.updateMany({ where: { userId: record.userId, usedAt: null }, data: { usedAt: new Date() } }),
  ]);
  await audit({ companyId: record.user.companyId, userId: record.userId, action: "password.reset", entity: "user", entityId: record.userId });

  // End this browser's session so the user logs in again with the new password.
  // (Sessions on other devices are stateless JWTs and expire after 7 days.)
  await deleteSession();
  redirect("/login?reset=1");
}
