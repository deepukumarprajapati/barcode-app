import { describe, expect, it } from "vitest";
import { parseScan } from "./scan-parse";

describe("parseScan", () => {
  it("reads a GS1 Digital Link URL with batch, serial and expiry", () => {
    const r = parseScan("https://labelforge.in/01/09012345678906/10/ABC123/21/XYZ9?17=261231");
    expect(r).toMatchObject({
      kind: "digital-link",
      gtin: "09012345678906",
      batch: "ABC123",
      serial: "XYZ9",
      expiry: "261231",
    });
  });

  it("reads a Digital Link path without a host", () => {
    const r = parseScan("/01/09012345678906/21/A%2FB");
    expect(r).toMatchObject({ gtin: "09012345678906", serial: "A/B" });
  });

  it("reads a bracketed GS1 element string", () => {
    const r = parseScan("(01)09012345678906(10)BATCH7(17)270131(21)12345");
    expect(r).toMatchObject({ kind: "gs1", gtin: "09012345678906", batch: "BATCH7", expiry: "270131", serial: "12345" });
  });

  it("reads raw GS1-128 data with FNC1 separators", () => {
    const raw = "]C1" + "0109012345678906" + "10" + "BATCH7" + GS + "21" + "12345" + GS + "17270131";
    const r = parseScan(raw);
    expect(r).toMatchObject({ kind: "gs1", gtin: "09012345678906", batch: "BATCH7", serial: "12345", expiry: "270131" });
  });

  it("reads raw GS1 data where the fixed-length AI 17 comes before a variable AI", () => {
    const raw = "0109012345678906" + "17270131" + "10BATCH7" + GS + "21SERIAL1";
    const r = parseScan(raw);
    expect(r).toMatchObject({ gtin: "09012345678906", expiry: "270131", batch: "BATCH7", serial: "SERIAL1" });
  });

  it("normalises a retail EAN-13 to GTIN-14", () => {
    expect(parseScan("9012345678906")).toEqual({ kind: "gtin", gtin: "09012345678906" });
  });

  it("accepts a valid EAN-8 and rejects a wrong check digit", () => {
    expect(parseScan("96385074")).toEqual({ kind: "gtin", gtin: "00000096385074" });
    expect(parseScan("9012345678901").kind).toBe("unknown");
  });

  it("rejects an expiry that is not YYMMDD", () => {
    const r = parseScan("https://x.in/01/09012345678906?17=2612");
    expect(r.kind).toBe("unknown");
    expect(r.error).toMatch(/YYMMDD/);
  });

  it("reads our public summary URL with batch and serial", () => {
    const r = parseScan("https://labelforge.in/summary/2509876000001?batch=B26004&serial=SN100");
    expect(r).toMatchObject({ kind: "digital-link", gtin: "02509876000001", batch: "B26004", serial: "SN100" });
  });

  it("reads a summary URL without batch or serial", () => {
    expect(parseScan("http://localhost:4004/summary/02509876000001")).toEqual({
      kind: "digital-link",
      gtin: "02509876000001",
    });
  });

  it("rejects a summary URL whose GTIN check digit is wrong", () => {
    expect(parseScan("https://labelforge.in/summary/09012345678901").kind).toBe("unknown");
  });

  it("reads a LabelForge country code", () => {
    expect(parseScan("in00000000001")).toEqual({ kind: "gtin", gtin: "IN00000000001" });
    expect(parseScan("https://labelforge.in/summary/IN00000000001?batch=B1")).toMatchObject({
      kind: "gtin",
      gtin: "IN00000000001",
      batch: "B1",
    });
  });

  it("rejects empty and unrelated text", () => {
    expect(parseScan("   ").kind).toBe("unknown");
    expect(parseScan("hello world").kind).toBe("unknown");
  });
});

const GS = "\u001d";
