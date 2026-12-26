import { describe, expect, it } from "vitest";
import { labelGaps } from "./label-ready";

describe("labelGaps", () => {
  it("lists the usual missing pack fields", () => {
    expect(
      labelGaps({
        mrp: null,
        netQuantity: null,
        unit: null,
        countryOfOrigin: null,
        foodMark: "VEG",
        ingredients: null,
        fssaiNo: null,
      }),
    ).toEqual(["MRP", "Net quantity", "Country of origin", "Ingredients", "FSSAI licence number"]);
  });

  it("returns nothing when a food pack is complete", () => {
    expect(
      labelGaps({
        mrp: 40,
        netQuantity: "400",
        unit: "g",
        countryOfOrigin: "India",
        foodMark: "VEG",
        ingredients: "Wheat flour",
        fssaiNo: "12345678901234",
      }),
    ).toEqual([]);
  });
});
