import type { PlanTier } from "@/generated/prisma/browser";

export interface PlanInfo {
  id: PlanTier;
  name: string;
  priceInr: number;
  amountPaise: number;
  tagline: string;
  maxProducts: number | null; // null = unlimited
  zplExport: boolean;
  bulkImport: boolean;
  serialization: boolean;
  features: string[];
}

export const PLANS: Record<PlanTier, PlanInfo> = {
  STARTER: {
    id: "STARTER",
    name: "Starter",
    priceInr: 0,
    amountPaise: 0,
    tagline: "For small brands getting started",
    maxProducts: 25,
    zplExport: false,
    bulkImport: false,
    serialization: false,
    features: [
      "Up to 25 products",
      "All 10 barcode types (EAN-13, GS1-128, QR, DataMatrix)",
      "PNG, SVG & PDF label sheets",
      "LabelForge country codes assigned automatically",
    ],
  },
  BUSINESS: {
    id: "BUSINESS",
    name: "Business",
    priceInr: 499,
    amountPaise: 49900,
    tagline: "For growing manufacturers & printing shops",
    maxProducts: null,
    zplExport: true,
    bulkImport: true,
    serialization: false,
    features: [
      "Unlimited products & batches",
      "Direct Zebra thermal printing (ZPL)",
      "Bulk CSV import (up to 5,000 rows)",
      "Labels with MRP, FSSAI, manufacturer and dates",
    ],
  },
  ENTERPRISE: {
    id: "ENTERPRISE",
    name: "Enterprise",
    priceInr: 1999,
    amountPaise: 199900,
    tagline: "For pharma, FMCG & anti-counterfeit protection",
    maxProducts: null,
    zplExport: true,
    bulkImport: true,
    serialization: true,
    features: [
      "Everything in Business",
      "Unique unit serialisation (GS1 Digital Link & DataMatrix)",
      "Anti-counterfeit consumer verification & scan analytics",
      "Priority WhatsApp & email support",
    ],
  },
};

export const PLAN_LIST: PlanInfo[] = [PLANS.STARTER, PLANS.BUSINESS, PLANS.ENTERPRISE];

export function effectivePlan(plan: PlanTier, planUntil: Date | null): PlanTier {
  if (plan === "STARTER") return "STARTER";
  if (planUntil && planUntil.getTime() < Date.now()) return "STARTER";
  return plan;
}

export function planFor(company: { plan: PlanTier; planUntil: Date | null }): PlanInfo {
  return PLANS[effectivePlan(company.plan, company.planUntil)];
}

const LIMIT_FEATURE = /^(up to \d+ products|unlimited products(?:\s*&\s*batches)?)$/i;

export function productLimitFeature(maxProducts: number | null): string {
  return maxProducts == null ? "Unlimited products" : `Up to ${maxProducts} products`;
}

/** Keep the public feature line aligned with the live product limit. */
export function syncPlanLimitFeature(maxProducts: number | null, features: string[]): string[] {
  let replaced = false;
  const next = features.flatMap((line) => {
    if (!LIMIT_FEATURE.test(line.trim())) return [line];
    if (replaced) return [];
    replaced = true;
    if (maxProducts == null && /batches/i.test(line)) return [line];
    return [productLimitFeature(maxProducts)];
  });
  if (!replaced && maxProducts != null) return [productLimitFeature(maxProducts), ...next];
  return next;
}

export function productLimitError(plan: PlanInfo, currentCount: number, adding = 1): string | null {
  if (plan.maxProducts == null) return null;
  if (currentCount + adding <= plan.maxProducts) return null;
  const left = Math.max(0, plan.maxProducts - currentCount);
  if (adding === 1) {
    return `Your ${plan.name} plan allows ${plan.maxProducts} products. Upgrade on the Billing page to add more.`;
  }
  return `Your ${plan.name} plan allows ${plan.maxProducts} products. You have room for ${left} more. Upgrade on the Billing page to import this file.`;
}
