"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { prefixError } from "@/lib/barcode/gtin";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { fieldErrors, formToObject, type FormState } from "@/lib/form";
import { deleteSession } from "@/lib/session";

const CompanySchema = z.object({
  name: z.string().min(2, "Enter the company name").max(120),
  gstin: z
    .string()
    .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GSTIN")
    .optional(),
  fssaiNo: z.string().regex(/^\d{14}$/, "FSSAI licence number is 14 digits").optional(),
  address: z.string().max(300).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  pincode: z.string().regex(/^\d{6}$/, "PIN code is 6 digits").optional(),
  phone: z.string().max(20).optional(),
  email: z.email("Enter a valid email").optional(),
});

export async function updateCompany(_state: FormState, formData: FormData): Promise<FormState> {
  const { user, companyId } = await requireCompany();
  if (user.role === "MEMBER") return { error: "Only the account owner can edit company details" };
  const raw = formToObject(formData);
  if (raw.gstin) raw.gstin = raw.gstin.toUpperCase();
  const parsed = CompanySchema.safeParse(raw);
  if (!parsed.success) return fieldErrors(parsed.error);

  const data = Object.fromEntries(Object.keys(CompanySchema.shape).map((k) => [k, parsed.data[k as keyof typeof parsed.data] ?? null]));
  await db.company.update({ where: { id: companyId }, data: { ...data, name: parsed.data.name } });
  await audit({ companyId, userId: user.id, action: "company.update", entity: "company", entityId: companyId });
  revalidatePath("/app", "layout");
  return { success: "Company details saved" };
}

const PrefixSchema = z.object({
  prefix: z.string().regex(/^\d+$/, "Digits only"),
  kind: z.enum(["GS1", "RCN"]),
  label: z.string().max(60).optional(),
  startAt: z.coerce.number().int().min(0).optional(),
});

export async function addPrefix(_state: FormState, formData: FormData): Promise<FormState> {
  const { user, companyId } = await requireCompany();
  const parsed = PrefixSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { prefix, kind, label, startAt } = parsed.data;

  const err = prefixError(prefix, kind);
  if (err) return { fieldErrors: { prefix: [err] } };
  if (await db.gs1Prefix.findUnique({ where: { companyId_prefix: { companyId, prefix } } })) {
    return { fieldErrors: { prefix: ["This prefix is already added"] } };
  }

  const created = await db.gs1Prefix.create({
    data: { companyId, prefix, kind, label, nextItemRef: startAt ?? 0 },
  });
  await audit({ companyId, userId: user.id, action: "prefix.create", entity: "prefix", entityId: created.id, meta: { prefix } });
  revalidatePath("/app/settings");
  return { success: `Prefix ${prefix} added` };
}

export async function deletePrefix(formData: FormData) {
  const { user, companyId } = await requireCompany();
  const id = String(formData.get("id"));
  const prefix = await db.gs1Prefix.findFirst({
    where: { id, companyId },
    include: { _count: { select: { products: true } } },
  });
  if (!prefix || prefix._count.products > 0) return;
  await db.gs1Prefix.delete({ where: { id } });
  await audit({ companyId, userId: user.id, action: "prefix.delete", entity: "prefix", entityId: id, meta: { prefix: prefix.prefix } });
  revalidatePath("/app/settings");
}

const BrandingSchema = z.object({
  logoUrl: z
    .string()
    .refine((v) => v.startsWith("/api/uploads/") || /^https?:\/\//.test(v), "Enter a logo URL or upload a logo")
    .optional(),
  brandColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a colour like #4f46e5").optional(),
  publicNote: z.string().max(300).optional(),
});

export async function updateBranding(_state: FormState, formData: FormData): Promise<FormState> {
  const { user, companyId } = await requireCompany();
  if (user.role === "MEMBER") return { error: "Only the account owner can edit the public page" };
  const parsed = BrandingSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  await db.company.update({
    where: { id: companyId },
    data: {
      logoUrl: parsed.data.logoUrl ?? null,
      brandColor: parsed.data.brandColor ?? null,
      publicNote: parsed.data.publicNote ?? null,
    },
  });
  revalidatePath("/app/settings");
  return { success: "Public page saved" };
}

const ClientSchema = z.object({
  name: z.string().min(2, "Enter the client brand name").max(120),
  address: z.string().max(300).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  phone: z.string().max(20).optional(),
  gstin: z
    .string()
    .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GSTIN")
    .optional(),
  fssaiNo: z.string().regex(/^\d{14}$/, "FSSAI licence number is 14 digits").optional(),
});

export async function addClientBrand(_state: FormState, formData: FormData): Promise<FormState> {
  const { user, companyId } = await requireCompany();
  if (user.role === "MEMBER") return { error: "Only the account owner can add a client brand" };
  const raw = formToObject(formData);
  if (raw.gstin) raw.gstin = raw.gstin.toUpperCase();
  const parsed = ClientSchema.safeParse(raw);
  if (!parsed.success) return fieldErrors(parsed.error);
  await db.clientBrand.create({ data: { companyId, ...parsed.data } });
  revalidatePath("/app/settings");
  revalidatePath("/app/products");
  return { success: "Client brand added" };
}

export async function deleteClientBrand(formData: FormData) {
  const { companyId } = await requireCompany();
  const id = String(formData.get("id") ?? "");
  await db.clientBrand.deleteMany({ where: { id, companyId } });
  revalidatePath("/app/settings");
}

export async function createApiKey(_state: FormState, formData: FormData): Promise<FormState & { key?: string }> {
  const { user, companyId } = await requireCompany();
  if (user.role !== "OWNER") return { error: "Only the account owner can create an API key" };
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { fieldErrors: { name: ["Enter a name for this key"] } };
  const count = await db.apiKey.count({ where: { companyId } });
  if (count >= 5) return { error: "You can keep up to 5 API keys" };
  const { newApiKey } = await import("@/lib/api-key");
  const created = newApiKey();
  await db.apiKey.create({ data: { companyId, name, prefix: created.prefix, keyHash: created.keyHash } });
  revalidatePath("/app/settings");
  return { success: "Copy this key now. It will not be shown again.", key: created.key };
}

export async function deleteApiKey(formData: FormData) {
  const { user, companyId } = await requireCompany();
  if (user.role !== "OWNER") return;
  await db.apiKey.deleteMany({ where: { id: String(formData.get("id") ?? ""), companyId } });
  revalidatePath("/app/settings");
}

export async function deleteAccount(_state: FormState, formData: FormData): Promise<FormState> {
  const { user, companyId } = await requireCompany();
  if (formData.get("confirm") !== "DELETE") return { error: "Type DELETE to confirm" };
  const dbUser = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await bcrypt.compare(String(formData.get("password") ?? ""), dbUser.passwordHash))) {
    return { error: "Password is incorrect" };
  }

  if (user.role === "OWNER") {
    await db.company.delete({ where: { id: companyId } });
  } else {
    await db.user.delete({ where: { id: user.id } });
  }
  await audit({ companyId: null, userId: null, action: "account.delete", entity: "user", meta: { role: user.role } });
  await deleteSession();
  redirect("/?deleted=1");
}
