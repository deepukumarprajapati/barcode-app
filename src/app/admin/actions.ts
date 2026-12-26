"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { fieldErrors, formToObject, type FormState } from "@/lib/form";
import { normalizeOfferCode } from "@/lib/billing/offers";
import { syncPlanLimitFeature } from "@/lib/billing/plans";
import { isRazorpayConfigured, refundRazorpayPayment } from "@/lib/billing/razorpay";
import { isCountryCode } from "@/lib/countries";
import { appUrl, newToken } from "@/lib/tokens";

const PlanSchema = z.object({
  id: z.enum(["STARTER", "BUSINESS", "ENTERPRISE"]),
  name: z.string().min(2).max(40),
  tagline: z.string().min(2).max(160),
  priceInr: z.coerce.number().int().min(0).max(1_000_000),
  maxProducts: z.string().optional(),
  features: z.string().min(2).max(2000),
  zplExport: z.string().optional(),
  bulkImport: z.string().optional(),
  serialization: z.string().optional(),
});

const OfferSchema = z
  .object({
    id: z.string().optional(),
    code: z.string().min(3).max(40),
    name: z.string().min(2).max(80),
    publicLabel: z.string().max(160).optional(),
    plan: z.enum(["ANY", "BUSINESS", "ENTERPRISE"]),
    discountKind: z.enum(["PERCENT", "AMOUNT", "NONE"]),
    percentOff: z.string().optional(),
    amountOffInr: z.string().optional(),
    extraDays: z.coerce.number().int().min(0).max(365),
    startsAt: z.string().optional(),
    endsAt: z.string().optional(),
    maxRedemptions: z.string().optional(),
    active: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.discountKind === "PERCENT") {
      const value = Number(data.percentOff);
      if (!Number.isInteger(value) || value < 1 || value > 100) {
        ctx.addIssue({ code: "custom", path: ["percentOff"], message: "Enter a percent from 1 to 100" });
      }
    }
    if (data.discountKind === "AMOUNT") {
      const value = Number(data.amountOffInr);
      if (!Number.isFinite(value) || value < 1) {
        ctx.addIssue({ code: "custom", path: ["amountOffInr"], message: "Enter an amount of at least Rs. 1" });
      }
    }
  });

function optionalDate(value: string | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function optionalInt(value: string | undefined) {
  if (!value) return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function savePlan(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = PlanSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  if (parsed.data.id === "STARTER" && parsed.data.priceInr !== 0) {
    return { error: "Starter stays free. Set paid prices on Business or Enterprise." };
  }

  const maxProducts = parsed.data.maxProducts ? Number(parsed.data.maxProducts) : null;
  if (parsed.data.maxProducts && (!Number.isInteger(maxProducts) || (maxProducts ?? 0) < 1)) {
    return { fieldErrors: { maxProducts: ["Enter a whole number, or leave blank for unlimited"] }, error: "Please fix the highlighted fields" };
  }

  const features = parsed.data.features
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (features.length === 0) return { error: "Add at least one feature line" };

  await db.planCatalog.update({
    where: { id: parsed.data.id },
    data: {
      name: parsed.data.name,
      tagline: parsed.data.tagline,
      priceInr: parsed.data.priceInr,
      maxProducts,
      features: syncPlanLimitFeature(maxProducts, features),
      zplExport: parsed.data.zplExport === "on",
      bulkImport: parsed.data.bulkImport === "on",
      serialization: parsed.data.serialization === "on",
    },
  });

  await audit({
    companyId: null,
    userId: admin.id,
    action: "plan.update",
    entity: "plan",
    entityId: parsed.data.id,
    meta: { priceInr: parsed.data.priceInr, maxProducts },
  });
  revalidatePath("/admin/pricing");
  revalidatePath("/app/billing");
  revalidatePath("/");
  return { success: `${parsed.data.name} plan saved` };
}

export async function saveOffer(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = OfferSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const code = normalizeOfferCode(parsed.data.code);
  const existing = await db.offer.findUnique({ where: { code } });
  if (existing && existing.id !== parsed.data.id) return { error: "That offer code is already in use" };

  const data = {
    code,
    name: parsed.data.name,
    publicLabel: parsed.data.publicLabel ?? null,
    plan: parsed.data.plan === "ANY" ? null : parsed.data.plan,
    percentOff: parsed.data.discountKind === "PERCENT" ? Number(parsed.data.percentOff) : null,
    amountOffPaise: parsed.data.discountKind === "AMOUNT" ? Math.round(Number(parsed.data.amountOffInr) * 100) : null,
    extraDays: parsed.data.extraDays,
    startsAt: optionalDate(parsed.data.startsAt),
    endsAt: optionalDate(parsed.data.endsAt),
    maxRedemptions: optionalInt(parsed.data.maxRedemptions),
    active: parsed.data.active === "on",
  };

  const offer = parsed.data.id
    ? await db.offer.update({ where: { id: parsed.data.id }, data })
    : await db.offer.create({ data });

  await audit({
    companyId: null,
    userId: admin.id,
    action: parsed.data.id ? "offer.update" : "offer.create",
    entity: "offer",
    entityId: offer.id,
    meta: { code },
  });
  revalidatePath("/admin/offers");
  revalidatePath("/app/billing");
  revalidatePath("/");
  return { success: `Offer ${code} saved` };
}

export async function setOfferActive(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  const offer = await db.offer.update({ where: { id }, data: { active } });
  await audit({
    companyId: null,
    userId: admin.id,
    action: active ? "offer.activate" : "offer.pause",
    entity: "offer",
    entityId: offer.id,
    meta: { code: offer.code },
  });
  revalidatePath("/admin/offers");
  revalidatePath("/app/billing");
  revalidatePath("/");
}

export async function assignCustomerPlan(formData: FormData) {
  const admin = await requireAdmin();
  const companyId = String(formData.get("companyId") ?? "");
  const plan = String(formData.get("plan") ?? "");
  const days = Number(formData.get("days") ?? 30);
  if (!companyId || !["STARTER", "BUSINESS", "ENTERPRISE"].includes(plan)) return;
  const planUntil = plan === "STARTER" ? null : new Date(Date.now() + Math.max(1, Math.min(days, 3650)) * 24 * 60 * 60 * 1000);
  await db.company.update({
    where: { id: companyId },
    data: { plan: plan as "STARTER" | "BUSINESS" | "ENTERPRISE", planUntil },
  });
  await audit({
    companyId,
    userId: admin.id,
    action: "customer.plan",
    entity: "company",
    entityId: companyId,
    meta: { plan, planUntil: planUntil?.toISOString() ?? null },
  });
  revalidatePath(`/admin/customers/${companyId}`);
  revalidatePath("/admin/customers");
  revalidatePath("/admin");
}

const CompanyEditSchema = z
  .object({
    companyId: z.string().min(1),
    name: z.string().min(2, "Enter the company name").max(120),
    countryCode: z.string().refine(isCountryCode, "Choose a country"),
    gstin: z
      .string()
      .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GSTIN")
      .optional(),
    fssaiNo: z.string().regex(/^\d{14}$/, "FSSAI licence number is 14 digits").optional(),
    address: z.string().max(300).optional(),
    city: z.string().max(80).optional(),
    state: z.string().max(80).optional(),
    pincode: z.string().max(20).optional(),
    phone: z.string().max(20).optional(),
    email: z.email("Enter a valid email").optional(),
  })
  .superRefine((data, ctx) => {
    if (data.pincode && data.countryCode === "IN" && !/^\d{6}$/.test(data.pincode)) {
      ctx.addIssue({ code: "custom", path: ["pincode"], message: "PIN code is 6 digits" });
    }
  });

export async function updateCustomerCompany(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const raw = formToObject(formData);
  if (raw.gstin) raw.gstin = raw.gstin.toUpperCase();
  const parsed = CompanyEditSchema.safeParse(raw);
  if (!parsed.success) return fieldErrors(parsed.error);

  const company = await db.company.findUnique({
    where: { id: parsed.data.companyId },
    select: { id: true, countryCode: true, _count: { select: { products: true } } },
  });
  if (!company) return { error: "Customer not found" };
  if (company._count.products > 0 && parsed.data.countryCode !== company.countryCode) {
    return { error: "Country stays fixed after the first product barcode is issued." };
  }

  await db.company.update({
    where: { id: company.id },
    data: {
      name: parsed.data.name,
      countryCode: parsed.data.countryCode,
      gstin: parsed.data.gstin ?? null,
      fssaiNo: parsed.data.fssaiNo ?? null,
      address: parsed.data.address ?? null,
      city: parsed.data.city ?? null,
      state: parsed.data.state ?? null,
      pincode: parsed.data.pincode ?? null,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email ?? null,
    },
  });
  await audit({
    companyId: company.id,
    userId: admin.id,
    action: "customer.update",
    entity: "company",
    entityId: company.id,
  });
  revalidatePath(`/admin/customers/${company.id}`);
  revalidatePath("/admin/customers");
  return { success: "Customer details saved" };
}

export async function setCustomerSuspended(formData: FormData) {
  const admin = await requireAdmin();
  const companyId = String(formData.get("companyId") ?? "");
  const suspend = String(formData.get("suspend") ?? "") === "true";
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 200);
  if (!companyId) return;
  const company = await db.company.update({
    where: { id: companyId },
    data: suspend
      ? { suspendedAt: new Date(), suspendedReason: reason || "Suspended by product owner" }
      : { suspendedAt: null, suspendedReason: null },
  });
  await audit({
    companyId: company.id,
    userId: admin.id,
    action: suspend ? "customer.suspend" : "customer.restore",
    entity: "company",
    entityId: company.id,
    meta: { reason: company.suspendedReason },
  });
  revalidatePath(`/admin/customers/${company.id}`);
  revalidatePath("/admin/customers");
}

export async function createCustomerResetLink(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.role === "ADMIN") return { error: "User not found" };

  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await db.$transaction([
    db.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
    db.passwordResetToken.create({ data: { userId: user.id, tokenHash: hash, expiresAt } }),
  ]);
  await audit({
    companyId: user.companyId,
    userId: admin.id,
    action: "customer.reset_link",
    entity: "user",
    entityId: user.id,
  });
  return { success: `Reset link for ${user.email}, valid for 30 minutes: ${appUrl()}/reset-password/${token}` };
}

export async function deleteCustomerCompany(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const companyId = String(formData.get("companyId") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (confirm !== "DELETE") return { error: "Type DELETE to confirm" };
  const company = await db.company.findUnique({ where: { id: companyId }, select: { id: true, name: true } });
  if (!company) return { error: "Customer not found" };

  await audit({
    companyId: null,
    userId: admin.id,
    action: "customer.delete",
    entity: "company",
    entityId: company.id,
    meta: { name: company.name },
  });
  await db.company.delete({ where: { id: company.id } });
  revalidatePath("/admin/customers");
  revalidatePath("/admin");
  redirect("/admin/customers");
}

export async function refundPayment(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const payment = await db.payment.findUnique({ where: { id }, include: { company: true } });
  if (!payment || payment.status !== "PAID") return;

  if (isRazorpayConfigured()) {
    if (!payment.razorpayPaymentId) return;
    await refundRazorpayPayment(payment.razorpayPaymentId, payment.amountPaise);
  }

  await db.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "REFUNDED", refundedAt: new Date() },
    });
    const stillCovered =
      payment.company.planUntil &&
      payment.periodEnd &&
      payment.company.planUntil.getTime() > payment.periodEnd.getTime() + 1000;
    if (!stillCovered && payment.company.plan === payment.plan) {
      await tx.company.update({
        where: { id: payment.companyId },
        data: { plan: "STARTER", planUntil: null },
      });
    }
  });

  await audit({
    companyId: payment.companyId,
    userId: admin.id,
    action: "payment.refund",
    entity: "payment",
    entityId: payment.id,
    meta: { amountPaise: payment.amountPaise },
  });
  revalidatePath("/admin/payments");
  revalidatePath(`/admin/customers/${payment.companyId}`);
  revalidatePath("/admin");
}

export async function setAdminProductStatus(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["ACTIVE", "DISCONTINUED"].includes(status)) return;
  const product = await db.product.update({
    where: { id },
    data: { status: status as "ACTIVE" | "DISCONTINUED" },
  });
  await audit({
    companyId: product.companyId,
    userId: admin.id,
    action: "catalog.status",
    entity: "product",
    entityId: product.id,
    meta: { status, gtin: product.gtin },
  });
  revalidatePath("/admin/catalog");
  revalidatePath(`/admin/customers/${product.companyId}`);
}

export async function setCountryNextSerial(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const countryCode = String(formData.get("countryCode") ?? "").toUpperCase();
  const nextSerial = Number(formData.get("nextSerial"));
  if (!isCountryCode(countryCode)) return { error: "Choose a country" };
  if (!Number.isInteger(nextSerial) || nextSerial < 1 || nextSerial > 2_000_000_000) {
    return { error: "Enter a whole serial number" };
  }
  const current = await db.labelForgeCountrySequence.findUnique({ where: { countryCode } });
  if (!current) return { error: "That country has not issued a barcode yet" };
  if (nextSerial < current.nextSerial) {
    return { error: "The next serial can only move forward, so issued numbers stay unique." };
  }
  await db.labelForgeCountrySequence.update({ where: { countryCode }, data: { nextSerial } });
  await audit({
    companyId: null,
    userId: admin.id,
    action: "numbering.next",
    entity: "sequence",
    entityId: countryCode,
    meta: { from: current.nextSerial, to: nextSerial },
  });
  revalidatePath("/admin/numbering");
  return { success: `${countryCode} next serial is now ${nextSerial}` };
}

export async function setAdminReportStatus(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["OPEN", "REVIEWED"].includes(status)) return;
  const report = await db.productReport.update({ where: { id }, data: { status } });
  await audit({
    companyId: report.companyId,
    userId: admin.id,
    action: "report.status",
    entity: "report",
    entityId: report.id,
    meta: { status },
  });
  revalidatePath("/admin/reports");
}
