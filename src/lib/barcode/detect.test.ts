import { describe, expect, it } from "vitest";
import { detectFreeSymbology, resolveFreeBarcode } from "./detect";

describe("detectFreeSymbology", () => {
  it("detects common retail lengths", () => {
    expect(detectFreeSymbology("8901207")).toBe("ean8");
    expect(detectFreeSymbology("01234567890")).toBe("upca");
    expect(detectFreeSymbology("8901207040337")).toBe("ean13");
    expect(detectFreeSymbology("18901207040334")).toBe("itf14");
    expect(detectFreeSymbology("SKU-100")).toBe("code128");
  });

  it("adds a missing EAN-13 check digit", () => {
    const result = resolveFreeBarcode("890120704033", "auto");
    expect(result).toEqual({ ok: true, symbology: "ean13", data: "8901207040337" });
  });
});
