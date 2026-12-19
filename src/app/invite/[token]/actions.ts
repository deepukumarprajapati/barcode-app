"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { fieldErrors, formToObject, type FormState } from "@/lib/form";
import { PasswordSchema } from "@/lib/passwords";
import { createSession } from "@/lib/session";
import { hashToken, isPast } from "@/lib/tokens";

const AcceptSchema = z.object({
  token: z.string().min(10),
  name: z.string().min(2, "Enter your name").max(80),
  password: PasswordSchema,
  consent: z.literal("on", { error: "You must accept the privacy policy to continue" }),
});

export async function acceptInvite(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = AcceptSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { token, name, password } = parsed.data;

  const invite = await db.invite.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!invite || invite.acceptedAt || isPast(invite.expiresAt)) {
    return { error: "This invite link is no longer valid. Ask the owner to send a new one." };
  }
  if (await db.user.findUnique({ where: { email: invite.email } })) {
    return { error: "An account with this email already exists. Log in instead." };
  }

  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    user = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name,
          email: invite.email,
          passwordHash,
          role: invite.role,
          companyId: invite.companyId,
          consentAt: new Date(),
          lastLoginAt: new Date(),
        },
      });
      await tx.invite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
      return created;
    });
  } catch {
    return { error: "Could not create your account. Try logging in instead." };
  }

  await audit({
    companyId: invite.companyId,
    userId: user.id,
    action: "invite.accept",
    entity: "user",
    entityId: user.id,
    meta: { role: user.role },
  });
  await createSession({ userId: user.id, role: user.role, companyId: user.companyId });
  redirect("/app");
}
