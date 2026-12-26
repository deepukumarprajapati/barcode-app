import { describe, expect, it } from "vitest";
import {
  buildGtin13,
  computeCheckDigit,
  gtinError,
  gtinLookupKeys,
  isLabelForgeGtin,
  isStoreLocalGtin,
  isValidGtin,
  prefixCapacity,
  prefixError,
  toDisplayGtin,
  toGtin14,
} from "./gtin";
import {
  buildDigitalLink,
  buildElementString,
  isValidYymmdd,
  parseElementString,
  validateAiFields,
} from "./gs1";
import { normalizeData } from "./symbologies";
import { buildSscc, cartonGtin14, weightBarcode } from "./product-codes";
import { isValidGtin as validGtin } from "./gtin";
import { buildLabelForgeCountryCode } from "./labelforge-code";
import { generateZpl } from "../labels/zpl";
import { getLayout } from "../labels/layouts";

describe("gtin", () => {
  it("computes GS1 check digits", () => {
    expect(computeCheckDigit("950600013435")).toBe(2);
    expect(computeCheckDigit("0950600013435")).toBe(2);
    expect(computeCheckDigit("629104150021")).toBe(3);
  });

  it("treats restricted circulation numbers as store-local", () => {
    expect(isStoreLocalGtin("2504567000001")).toBe(true);
    expect(isStoreLocalGtin(buildGtin13("2900001", 0))).toBe(false);
    expect(isLabelForgeGtin(buildGtin13("2900001", 0))).toBe(true);
    expect(isLabelForgeGtin(buildGtin13("851", 1))).toBe(true);
    expect(isLabelForgeGtin("IN00000000001")).toBe(true);
    expect(isStoreLocalGtin("IN00000000001")).toBe(false);
    expect(isStoreLocalGtin(buildGtin13("851", 1))).toBe(false);
    expect(buildGtin13("851", 1).startsWith("851000000001")).toBe(true);
    expect(buildLabelForgeCountryCode("IN", 1)).toBe("IN00000000001");
    expect(buildLabelForgeCountryCode("US", 7)).toBe("US00000000007");
    expect(isStoreLocalGtin("8901234567890")).toBe(false);
    expect(gtinLookupKeys("2504567000001")).toContain("02504567000001");
  });

  it("validates GTINs", () => {
    expect(isValidGtin("9506000134352")).toBe(true);
    expect(isValidGtin("09506000134352")).toBe(true);
    expect(isValidGtin("9506000134353")).toBe(false);
    expect(isValidGtin("12345")).toBe(false);
    expect(gtinError("9506000134353")).toMatch(/expected 2/);
  });

  it("converts between GTIN-13 and GTIN-14", () => {
    expect(toGtin14("9506000134352")).toBe("09506000134352");
    expect(toGtin14("in00000000001")).toBe("IN00000000001");
    expect(gtinError("IN00000000001")).toBeNull();
    expect(gtinError("ZZ00000000001")).toBe("Unknown country code");
    expect(toDisplayGtin("09506000134352")).toBe("9506000134352");
  });

  it("builds sequential GTIN-13s from a prefix", () => {
    expect(buildGtin13("8901234", 0)).toBe("8901234000007");
    expect(buildGtin13("8901234", 1)).toMatch(/^890123400001\d$/);
    expect(isValidGtin(buildGtin13("8901234", 4567))).toBe(true);
    expect(() => buildGtin13("8901234", prefixCapacity("8901234"))).toThrow();
  });

  it("validates prefixes", () => {
    expect(prefixError("8901234", "GS1")).toBeNull();
    expect(prefixError("2501", "GS1")).not.toBeNull();
    expect(prefixError("2501", "RCN")).toBeNull();
    expect(prefixError("2900001", "RCN")).not.toBeNull();
    expect(prefixError("2900001", "LABELFORGE")).toBeNull();
    expect(prefixError("8901", "RCN")).not.toBeNull();
  });
});

describe("gs1", () => {
  it("validates dates", () => {
    expect(isValidYymmdd("261231")).toBe(true);
    expect(isValidYymmdd("260230")).toBe(false);
    expect(isValidYymmdd("261300")).toBe(false);
    expect(isValidYymmdd("261200")).toBe(true);
  });

  it("builds element strings with fixed-length AIs first", () => {
    expect(
      buildElementString([
        { ai: "10", value: "ABC" },
        { ai: "01", value: "09506000134352" },
        { ai: "17", value: "261231" },
      ]),
    ).toBe("(01)09506000134352(17)261231(10)ABC");
  });

  it("parses element strings", () => {
    expect(parseElementString("(01)09506000134352(10)AB-1")).toEqual([
      { ai: "01", value: "09506000134352" },
      { ai: "10", value: "AB-1" },
    ]);
    expect(() => parseElementString("0109506000134352")).toThrow();
  });

  it("reports AI errors", () => {
    expect(validateAiFields([{ ai: "01", value: "09506000134353" }])[0]).toMatch(/check digit/);
    expect(validateAiFields([{ ai: "17", value: "263045" }])[0]).toMatch(/YYMMDD/);
    expect(validateAiFields([{ ai: "10", value: "x".repeat(21) }])[0]).toMatch(/at most 20/);
    expect(validateAiFields([{ ai: "10", value: "AB#1" }])[0]).toMatch(/not allowed/);
  });

  it("builds digital links", () => {
    expect(buildDigitalLink("https://x.in/", "09506000134352", { batch: "B 1", expiry: "261231" })).toBe(
      "https://x.in/01/09506000134352/10/B%201?17=261231",
    );
  });
});

describe("normalizeData", () => {
  it("adds and checks EAN-13 check digits", () => {
    expect(normalizeData("ean13", "950600013435")).toEqual({ ok: true, data: "9506000134352" });
    expect(normalizeData("ean13", "9506000134352")).toEqual({ ok: true, data: "9506000134352" });
    expect(normalizeData("ean13", "9506000134351").ok).toBe(false);
  });

  it("validates GS1 data", () => {
    expect(normalizeData("gs1-128", "(01)09506000134352(10)ABC").ok).toBe(true);
    expect(normalizeData("gs1datamatrix", "(01)123").ok).toBe(false);
  });
});

describe("zpl", () => {
  it("emits one label per item with FNC1 escapes for GS1 DataMatrix", () => {
    const zpl = generateZpl(
      [
        { symbology: "ean13", data: "9506000134352", lines: ["Biscuit"] },
        { symbology: "gs1datamatrix", data: "(01)09506000134352(10)B1(17)261231", lines: [] },
      ],
      getLayout("t-50x25")!,
    );
    expect(zpl.match(/\^XA/g)).toHaveLength(2);
    expect(zpl).toContain("^BEN");
    expect(zpl).toContain("^FD_10109506000134352");
    expect(zpl).toContain("10B1_117261231");
  });

  it("prints every text line, including manufacturing and expiry", () => {
    const zpl = generateZpl(
      [
        {
          symbology: "ean13",
          data: "2504567000001",
          lines: ["Brown Bread 400 g", "MRP Rs. 55.00", "Net Qty: 400 g", "Batch: BB261219", "Mfg: 12/2026", "Exp: 12/2026"],
        },
      ],
      getLayout("t-50x25")!,
    );
    expect(zpl).toContain("Mfg: 12/2026");
    expect(zpl).toContain("Exp: 12/2026");
    expect(zpl).toContain("Batch: BB261219");
  });
});

describe("carton and weight codes", () => {
  it("builds a valid carton GTIN-14", () => {
    const carton = cartonGtin14("2504567000001");
    expect(carton).toHaveLength(14);
    expect(validGtin(carton)).toBe(true);
    expect(carton.startsWith("1")).toBe(true);
  });

  it("embeds grams in an in-store weight barcode", () => {
    const code = weightBarcode("2504567000001", "400", "g");
    expect(code).toHaveLength(13);
    expect(validGtin(code)).toBe(true);
    expect(code.slice(7, 12)).toBe("00400");
  });

  it("builds an 18-digit pallet SSCC", () => {
    const sscc = buildSscc("8901234", "42");
    expect(sscc).toHaveLength(18);
    expect(computeCheckDigit(sscc.slice(0, 17))).toBe(Number(sscc.at(-1)));
  });
});
