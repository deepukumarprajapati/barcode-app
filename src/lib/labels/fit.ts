const PT_TO_MM = 0.3528;

export function pdfLineHeight(fontPt: number): number {
  return fontPt * PT_TO_MM * 1.2;
}

/** Shrink the font until every line and a usable barcode fit in the label. */
export function fitPdfFont(lineCount: number, innerH: number, maxFontPt: number, minBarcodeMm: number): number {
  const minFontPt = 4;
  let fontPt = Math.max(minFontPt, maxFontPt);
  while (fontPt > minFontPt) {
    const textH = Math.max(0, lineCount) * pdfLineHeight(fontPt);
    if (textH + minBarcodeMm <= innerH) break;
    fontPt = Math.round((fontPt - 0.25) * 100) / 100;
  }
  return fontPt;
}

export function fitZplFont(lineCount: number, labelHeightDots: number, padDots: number, maxFont: number): number {
  const minFont = 12;
  const gap = 3;
  const minBarcode = 36;
  let font = Math.max(minFont, maxFont);
  while (font > minFont) {
    const textH = Math.max(0, lineCount) * (font + gap);
    if (padDots * 2 + textH + minBarcode + 8 <= labelHeightDots) break;
    font -= 1;
  }
  return font;
}
