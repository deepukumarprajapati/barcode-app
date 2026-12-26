import { describe, expect, it } from "vitest";
import { PLANS, effectivePlan, planFor, productLimitError } from "./plans";

describe("plans", () => {
  it("downgrades an expired paid plan to Starter", () => {
    expect(effectivePlan("BUSINESS", new Date("2020-01-01"))).toBe("STARTER");
    expect(effectivePlan("BUSINESS", new Date("2099-01-01"))).toBe("BUSINESS");
    expect(effectivePlan("STARTER", null)).toBe("STARTER");
  });

  it("blocks adding products past the Starter limit", () => {
    const starter = planFor({ plan: "STARTER", planUntil: null });
    expect(productLimitError(starter, 24, 1)).toBeNull();
    expect(productLimitError(starter, 25, 1)).toMatch(/25 products/);
    expect(productLimitError(starter, 20, 6)).toMatch(/room for 5/);
    expect(productLimitError(PLANS.BUSINESS, 500, 1)).toBeNull();
  });
});
