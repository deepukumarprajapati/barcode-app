export interface LabelLayout {
  id: string;
  name: string;
  kind: "thermal" | "sheet";
  labelWidth: number;
  labelHeight: number;
  /** Sheet layouts only, all in mm. */
  sheet?: {
    pageWidth: number;
    pageHeight: number;
    columns: number;
    rows: number;
    marginTop: number;
    marginLeft: number;
    gapX: number;
    gapY: number;
  };
}

const A4 = { pageWidth: 210, pageHeight: 297 };

export const LABEL_LAYOUTS: LabelLayout[] = [
  { id: "t-50x25", name: "Thermal 50 x 25 mm", kind: "thermal", labelWidth: 50, labelHeight: 25 },
  { id: "t-38x25", name: "Thermal 38 x 25 mm", kind: "thermal", labelWidth: 38, labelHeight: 25 },
  { id: "t-75x50", name: "Thermal 75 x 50 mm", kind: "thermal", labelWidth: 75, labelHeight: 50 },
  { id: "t-100x50", name: "Thermal 100 x 50 mm", kind: "thermal", labelWidth: 100, labelHeight: 50 },
  { id: "t-100x150", name: "Thermal 100 x 150 mm (shipping)", kind: "thermal", labelWidth: 100, labelHeight: 150 },
  {
    id: "a4-65",
    name: "A4 sheet, 65 labels (38.1 x 21.2 mm)",
    kind: "sheet",
    labelWidth: 38.1,
    labelHeight: 21.2,
    sheet: { ...A4, columns: 5, rows: 13, marginTop: 10.7, marginLeft: 4.7, gapX: 2.5, gapY: 0 },
  },
  {
    id: "a4-24",
    name: "A4 sheet, 24 labels (63.5 x 33.9 mm)",
    kind: "sheet",
    labelWidth: 63.5,
    labelHeight: 33.9,
    sheet: { ...A4, columns: 3, rows: 8, marginTop: 12.9, marginLeft: 7.2, gapX: 2.5, gapY: 0 },
  },
  {
    id: "a4-8",
    name: "A4 sheet, 8 labels (99.1 x 67.7 mm)",
    kind: "sheet",
    labelWidth: 99.1,
    labelHeight: 67.7,
    sheet: { ...A4, columns: 2, rows: 4, marginTop: 13, marginLeft: 4.7, gapX: 2.5, gapY: 0 },
  },
];

export function getLayout(id: string): LabelLayout | undefined {
  return LABEL_LAYOUTS.find((l) => l.id === id);
}

export interface LabelItem {
  symbology: string;
  data: string;
  lines: string[];
}
