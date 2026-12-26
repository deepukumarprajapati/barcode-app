import { describe, expect, it } from "vitest";
import { applyOfferPrice, normalizeOfferCode, offerPlanError, offerWindowError } from "./offers";

describe("offers", () => {
  it("normalizes offer codes", () => {
    expect(normalizeOfferCode(" new year ")).toBe("NEWYEAR");
  });

  it("applies a percent discount and extra days", () => {
    expect(applyOfferPrice(49900, { percentOff: 20, amountOffPaise: null, extraDays: 7 })).toEqual({
      amountPaise: 39920,
      extraDays: 7,
      periodDays: 37,
    });
  });

  it("allows a fully free offer and keeps a one-rupee floor otherwise", () => {
    expect(applyOfferPrice(49900, { percentOff: 100, amountOffPaise: null, extraDays: 0 }).amountPaise).toBe(0);
    expect(applyOfferPrice(49900, { percentOff: null, amountOffPaise: 49850, extraDays: 0 }).amountPaise).toBe(100);
  });

  it("rejects an offer outside its window or plan", () => {
    const offer = {
      code: "BIZ",
      plan: "BUSINESS" as const,
      percentOff: 10,
      amountOffPaise: null,
      extraDays: 0,
      active: true,
      startsAt: new Date("2026-01-01"),
      endsAt: new Date("2026-01-31"),
      maxRedemptions: 2,
      redemptionCount: 2,
    };
    expect(offerWindowError(offer, new Date("2026-02-01"))).toMatch(/ended/);
    expect(offerWindowError(offer, new Date("2026-01-15"))).toMatch(/fully used/);
    expect(offerPlanError(offer, "ENTERPRISE")).toMatch(/Business/);
  });
});
