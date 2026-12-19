"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { sendEmail } from "@/lib/email";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { formToObject } from "@/lib/form";
import { appUrl, newToken } from "@/lib/tokens";

export interface TeamState {
  error?: string;
  success?: string;
  /** Returned only when email is not configured, so the owner can share the link directly. */
  inviteUrl?: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

const INVITE_DAYS = 7;

const InviteSchema = z.object({
  email: z.email("Enter a valid email").transform((v) => v.toLowerCase()),
  role: z.enum(["MEMBER", "OWNER"]).default("MEMBER"),
});

export async function inviteMember(_state: TeamState | undefined, formData: FormData): Promise<TeamState> {
  const { user, companyId } = await requireCompany();
  if (user.role !== "OWNER") return { error: "Only the account owner can invite team members" };

  const parsed = InviteSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) (fieldErrors[String(issue.path[0])] ??= []).push(issue.message);
    return { fieldErrors };
  }
  const { email, role } = parsed.data;

  if (await db.user.findUnique({ where: { email } })) {
    return { fieldErrors: { email: ["This email already has a LabelForge account"] } };
  }

  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);
  await db.$transaction([
    db.invite.deleteMany({ where: { companyId, email, acceptedAt: null } }),
    db.invite.create({
      data: { companyId, email, role, tokenHash: hash, invitedById: user.id, expiresAt },
    }),
  ]);

  const inviteUrl = `${appUrl()}/invite/${token}`;
  const company = await db.company.findUniqueOrThrow({ where: { id: companyId }, select: { name: true } });
  const result = await sendEmail({
    to: email,
    subject: `${user.name} invited you to ${company.name} on LabelForge`,
    text: `${user.name} invited you to join ${company.name} on LabelForge.\n\nSet up your account here (link valid for ${INVITE_DAYS} days):\n${inviteUrl}\n\nIf you did not expect this, you can ignore this email.`,
  });

  await audit({
    companyId,
    userId: user.id,
    action: "team.invite",
    entity: "invite",
    meta: { email, role, delivery: result.mode },
  });
  revalidatePath("/app/team");

  if (result.mode === "logged") {
    return {
      success: `Invite created for ${email}. Email is not configured yet, so share this link with them:`,
      inviteUrl,
    };
  }
  return { success: `Invite sent to ${email}` };
}

export async function revokeInvite(formData: FormData) {
  const { user, companyId } = await requireCompany();
  if (user.role !== "OWNER") return;
  const id = String(formData.get("id"));
  const invite = await db.invite.findFirst({ where: { id, companyId, acceptedAt: null } });
  if (!invite) return;
  await db.invite.delete({ where: { id } });
  await audit({ companyId, userId: user.id, action: "team.invite.revoke", entity: "invite", entityId: id, meta: { email: invite.email } });
  revalidatePath("/app/team");
}

export async function removeMember(formData: FormData) {
  const { user, companyId } = await requireCompany();
  if (user.role !== "OWNER") return;
  const id = String(formData.get("id"));
  if (id === user.id) return;
  const member = await db.user.findFirst({ where: { id, companyId, role: "MEMBER" } });
  if (!member) return;
  await db.user.delete({ where: { id } });
  await audit({ companyId, userId: user.id, action: "team.member.remove", entity: "user", entityId: id, meta: { email: member.email } });
  revalidatePath("/app/team");
}
