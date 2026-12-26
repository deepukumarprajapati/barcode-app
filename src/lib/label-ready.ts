export interface LabelReadyInput {
  mrp: unknown;
  netQuantity: string | null;
  unit: string | null;
  countryOfOrigin: string | null;
  foodMark: string | null;
  ingredients: string | null;
  fssaiNo: string | null;
}

/** Checks the fields Indian packaged-goods labels usually need. */
export function labelGaps(product: LabelReadyInput): string[] {
  const gaps: string[] = [];
  if (product.mrp == null || product.mrp === "") gaps.push("MRP");
  if (!product.netQuantity || !product.unit) gaps.push("Net quantity");
  if (!product.countryOfOrigin) gaps.push("Country of origin");
  if (product.foodMark && !product.ingredients) gaps.push("Ingredients");
  if (product.foodMark && !product.fssaiNo) gaps.push("FSSAI licence number");
  return gaps;
}
