export interface OfferPricing {
  code: string;
  plan: "STARTER" | "BUSINESS" | "ENTERPRISE" | null;
  percentOff: number | null;
  amountOffPaise: number | null;
  extraDays: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  maxRedemptions: number | null;
  redemptionCount: number;
}

export function normalizeOfferCode(code: string) {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

export function offerWindowError(offer: OfferPricing, now = new Date()): string | null {
  if (!offer.active) return "This offer is not active";
  if (offer.startsAt && offer.startsAt.getTime() > now.getTime()) return "This offer has not started yet";
  if (offer.endsAt && offer.endsAt.getTime() < now.getTime()) return "This offer has ended";
  if (offer.maxRedemptions != null && offer.redemptionCount >= offer.maxRedemptions) return "This offer has been fully used";
  return null;
}

export function offerPlanError(offer: OfferPricing, plan: "BUSINESS" | "ENTERPRISE"): string | null {
  if (offer.plan && offer.plan !== plan) return `This offer applies to the ${offer.plan === "BUSINESS" ? "Business" : "Enterprise"} plan`;
  return null;
}

/** Applies an offer to a list price. A free result is allowed; otherwise the charge stays at least Rs. 1. */
export function applyOfferPrice(listAmountPaise: number, offer: Pick<OfferPricing, "percentOff" | "amountOffPaise" | "extraDays">) {
  let amountPaise = listAmountPaise;
  if (offer.percentOff != null) {
    amountPaise = Math.round((listAmountPaise * (100 - offer.percentOff)) / 100);
  } else if (offer.amountOffPaise != null) {
    amountPaise = listAmountPaise - offer.amountOffPaise;
  }
  if (amountPaise < 0) amountPaise = 0;
  if (amountPaise > 0 && amountPaise < 100) amountPaise = 100;
  const extraDays = Math.max(0, offer.extraDays);
  return { amountPaise, extraDays, periodDays: 30 + extraDays };
}
