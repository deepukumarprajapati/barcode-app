import { describe, expect, it } from "vitest";
import { fitPdfFont, fitZplFont, pdfLineHeight } from "./fit";

const SIX_LINES = [
  "Brown Bread 400 g",
  "MRP Rs. 55.00 (incl. of all taxes)",
  "Net Qty: 400 g",
  "Batch: BB261219",
  "Mfg: 12/2026",
  "Exp: 12/2026",
];

describe("label fit", () => {
  it("keeps six text lines and a barcode on a 50 x 25 mm label", () => {
    const pad = Math.max(1, 25 * 0.05);
    const innerH = 25 - pad * 2;
    const fontPt = fitPdfFont(SIX_LINES.length, innerH, Math.min(10, 25 / 4.5), 8);
    expect(SIX_LINES.length * pdfLineHeight(fontPt) + 8).toBeLessThanOrEqual(innerH + 0.01);
    expect(fontPt).toBeGreaterThanOrEqual(4);
  });

  it("keeps six text lines and a barcode on ZPL for a 50 x 25 mm label", () => {
    const h = Math.round(25 * 8);
    const pad = Math.round(1.5 * 8);
    const font = fitZplFont(SIX_LINES.length, h, pad, Math.min(30, Math.round(h / 7)));
    expect(pad * 2 + SIX_LINES.length * (font + 3) + 36 + 8).toBeLessThanOrEqual(h);
    expect(font).toBeGreaterThanOrEqual(12);
  });
});
