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
      "GS1 prefix & GTIN auto-assignment",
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
      "Legal Metrology & FSSAI label templates",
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
