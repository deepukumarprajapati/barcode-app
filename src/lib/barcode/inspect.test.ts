import { describe, expect, it } from "vitest";
import { inspectBarcode } from "./inspect";

describe("inspectBarcode", () => {
  it("accepts a valid EAN-13", () => {
    const result = inspectBarcode("8901207040337");
    expect(result).toMatchObject({
      ok: true,
      symbology: "ean13",
      data: "8901207040337",
      checkDigit: "valid",
    });
  });

  it("completes a 12-digit EAN-13 body", () => {
    const result = inspectBarcode("890120704033");
    expect(result).toMatchObject({
      ok: true,
      symbology: "ean13",
      data: "8901207040337",
      checkDigit: "added",
    });
  });

  it("reports the expected check digit", () => {
    const result = inspectBarcode("8901207040330");
    expect(result).toMatchObject({
      ok: false,
      expectedCheckDigit: 7,
      corrected: "8901207040337",
    });
  });

  it("accepts a valid UPC-A", () => {
    const result = inspectBarcode("036000291452");
    expect(result).toMatchObject({
      ok: true,
      symbology: "upca",
      data: "036000291452",
      checkDigit: "valid",
    });
  });

  it("reads a LabelForge country code", () => {
    const result = inspectBarcode("IN00000000001");
    expect(result).toMatchObject({
      ok: true,
      title: "LabelForge country code",
      lookupGtin: "IN00000000001",
      symbology: "code128",
    });
  });

  it("reads a GS1 element string", () => {
    const result = inspectBarcode("(01)08901207040337(10)BB261219");
    expect(result).toMatchObject({
      ok: true,
      lookupGtin: "08901207040337",
    });
    expect(result?.ok && result.notes).toContain("Batch BB261219");
  });
});
