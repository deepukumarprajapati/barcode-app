import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import type { PlanTier } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { PLANS, effectivePlan, syncPlanLimitFeature, type PlanInfo } from "./plans";

function fromRow(row: {
  id: PlanTier;
  name: string;
  priceInr: number;
  tagline: string;
  maxProducts: number | null;
  zplExport: boolean;
  bulkImport: boolean;
  serialization: boolean;
  features: string[];
}): PlanInfo {
  return {
    id: row.id,
    name: row.name,
    priceInr: row.priceInr,
    amountPaise: row.priceInr * 100,
    tagline: row.tagline,
    maxProducts: row.maxProducts,
    zplExport: row.zplExport,
    bulkImport: row.bulkImport,
    serialization: row.serialization,
    features: syncPlanLimitFeature(row.maxProducts, row.features),
  };
}

async function ensureCatalog() {
  const count = await db.planCatalog.count();
  if (count === 3) return;
  for (const plan of Object.values(PLANS)) {
    await db.planCatalog.upsert({
      where: { id: plan.id },
      update: {},
      create: {
        id: plan.id,
        name: plan.name,
        priceInr: plan.priceInr,
        tagline: plan.tagline,
        maxProducts: plan.maxProducts,
        zplExport: plan.zplExport,
        bulkImport: plan.bulkImport,
        serialization: plan.serialization,
        features: plan.features,
      },
    });
  }
}

export const loadPlans = cache(async (): Promise<Record<PlanTier, PlanInfo>> => {
  await ensureCatalog();
  const rows = await db.planCatalog.findMany();
  const plans = { ...PLANS };
  for (const row of rows) plans[row.id] = fromRow(row);
  return plans;
});

export async function loadPlanList(): Promise<PlanInfo[]> {
  const plans = await loadPlans();
  return [plans.STARTER, plans.BUSINESS, plans.ENTERPRISE];
}

export async function loadPlanFor(company: { plan: PlanTier; planUntil: Date | null }): Promise<PlanInfo> {
  const plans = await loadPlans();
  return plans[effectivePlan(company.plan, company.planUntil)];
}

export async function loadPublicOffers() {
  await io();
  const now = new Date();
  return db.offer.findMany({
    where: {
      active: true,
      publicLabel: { not: null },
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
}
