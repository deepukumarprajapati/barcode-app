"use client";

import { useState } from "react";
import Papa from "papaparse";
import { Download } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { resolveFreeBarcode } from "@/lib/barcode/detect";
import { LABEL_LAYOUTS } from "@/lib/labels/layouts";

type SheetRow = {
  code: string;
  name: string;
  brand: string;
  mrp: string;
  quantity: string;
  copies: number;
};

const SAMPLE = `barcode,name,brand,mrp,quantity,copies
8901207040337,Masala Biscuits 100 g,Sunrise,20,100 g,1
IN00000000001,India Sample Pack,Kaveri,99,1 pc,2`;

function cell(row: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    const value = row[key] ?? row[key.toUpperCase()] ?? row[key.toLowerCase()];
    if (value?.trim()) return value.trim();
  }
  return "";
}

function parseRows(text: string): { rows: SheetRow[]; error?: string } {
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  if (parsed.errors.length) return { rows: [], error: parsed.errors[0]?.message ?? "Could not read that CSV." };
  if (!parsed.meta.fields?.some((field) => ["barcode", "code", "gtin"].includes(field.trim().toLowerCase()))) {
    return { rows: [], error: "The first row needs a barcode, code, or gtin column." };
  }
  const rows: SheetRow[] = [];
  for (const [index, raw] of parsed.data.entries()) {
    const normalized = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key.trim().toLowerCase(), value ?? ""]));
    const code = cell(normalized, ["barcode", "code", "gtin"]);
    if (!code) continue;
    const resolved = resolveFreeBarcode(code, "auto");
    if (!resolved.ok) return { rows: [], error: `Row ${index + 2}: ${resolved.errors.join(", ")}` };
    const copies = Math.min(50, Math.max(1, Math.floor(Number(cell(normalized, ["copies"]) || "1") || 1)));
    rows.push({
      code: resolved.data,
      name: cell(normalized, ["name", "product"]).slice(0, 60),
      brand: cell(normalized, ["brand"]).slice(0, 40),
      mrp: cell(normalized, ["mrp"]).slice(0, 12),
      quantity: cell(normalized, ["quantity", "net_quantity", "netquantity"]).slice(0, 24),
      copies,
    });
  }
  if (rows.length === 0) return { rows: [], error: "The file has no barcode rows." };
  if (rows.length > 40) return { rows: [], error: "You can print up to 40 barcodes at a time." };
  return { rows };
}

export function FreeBarcodeSheetTool() {
  const layouts = LABEL_LAYOUTS.filter((layout) => layout.kind === "sheet");
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [printSize, setPrintSize] = useState(layouts.find((layout) => layout.id === "a4-24")?.id ?? layouts[0]?.id ?? "a4-24");
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const parsed = parseRows(text);
    setRows(parsed.rows);
    setError(parsed.error ?? null);
  }

  async function download() {
    if (rows.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/public/barcode-sheet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: rows,
          printSize,
          scale: 3,
          heightMm: 14,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Could not create the PDF.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "barcode-sheet.pdf";
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "barcode-sheet-sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium text-slate-700" htmlFor="csv-file">
          CSV file
        </label>
        <Input id="csv-file" className="mt-1.5" type="file" accept=".csv,text/csv" onChange={(event) => onFile(event.target.files?.[0])} />
        <p className="mt-2 text-sm text-slate-500">Columns: barcode, name, brand, mrp, quantity, copies. Name and the other details are optional.</p>
        <button type="button" onClick={downloadSample} className="mt-3 text-sm font-medium text-indigo-600 hover:underline">
          Download sample CSV
        </button>
        <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="print-size">
          Print size
        </label>
        <Select id="print-size" className="mt-1.5" value={printSize} onChange={(event) => setPrintSize(event.target.value)}>
          {layouts.map((layout) => (
            <option key={layout.id} value={layout.id}>
              {layout.name}
            </option>
          ))}
        </Select>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        <Button type="button" className="mt-5" onClick={download} disabled={busy || rows.length === 0}>
          <Download className="h-4 w-4" aria-hidden />
          {busy ? "Creating PDF..." : "Download PDF"}
        </Button>
      </div>
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-900">Rows ready to print</h2>
        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Upload a CSV to preview the barcodes.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {rows.map((row) => (
              <li key={`${row.code}-${row.copies}`} className="py-2">
                <p className="font-mono text-slate-900">{row.code}</p>
                <p className="text-slate-500">
                  {[row.name, row.brand, row.mrp && `Rs. ${row.mrp}`, row.quantity, `${row.copies} ${row.copies === 1 ? "copy" : "copies"}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
