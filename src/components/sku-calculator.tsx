"use client";

import { useState } from "react";
import Link from "next/link";
import { Calculator, Plus, Trash2, ArrowRight } from "lucide-react";
import { Button, Input, buttonClass } from "@/components/ui";

interface ProductRow {
  id: number;
  name: string;
  sizes: number;
  variants: number;
}

const INITIAL_ROWS: ProductRow[] = [
  { id: 1, name: "Floor Cleaner", sizes: 2, variants: 2 },
  { id: 2, name: "Hand Wash", sizes: 2, variants: 1 },
];

export function SkuCalculator({
  starterName,
  starterLimit,
  businessName,
  businessPriceInr,
}: {
  starterName: string;
  starterLimit: number | null;
  businessName: string;
  businessPriceInr: number;
}) {
  const [rows, setRows] = useState<ProductRow[]>(INITIAL_ROWS);
  const [nextId, setNextId] = useState(3);

  const totalSkus = rows.reduce((sum, r) => sum + Math.max(1, r.sizes) * Math.max(1, r.variants), 0);
  const starterFits = starterLimit == null || totalSkus <= starterLimit;
  const recommended = starterFits
    ? `${starterName} (Free)`
    : `${businessName} (Rs. ${businessPriceInr.toLocaleString("en-IN")}/mo)`;

  function updateRow(id: number, patch: Partial<ProductRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((prev) => [...prev, { id: nextId, name: "", sizes: 1, variants: 1 }]);
    setNextId((n) => n + 1);
  }

  function removeRow(id: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-indigo-900/5 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Calculator className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h3 className="text-lg font-semibold text-slate-900">SKU &amp; Barcode Calculator</h3>
          <p className="text-sm text-slate-500">Each size, flavour, or colour needs its own GTIN barcode.</p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <div className="hidden grid-cols-12 gap-3 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400 sm:grid">
          <span className="col-span-5">Product</span>
          <span className="col-span-3">Pack sizes</span>
          <span className="col-span-3">Flavours / variants</span>
          <span className="col-span-1 text-right">GTINs</span>
        </div>

        {rows.map((r) => {
          const rowTotal = Math.max(1, r.sizes) * Math.max(1, r.variants);
          return (
            <div key={r.id} className="grid grid-cols-12 items-center gap-2 rounded-2xl bg-slate-50 p-3 sm:gap-3">
              <div className="col-span-12 sm:col-span-5">
                <Input
                  value={r.name}
                  onChange={(e) => updateRow(r.id, { name: e.target.value })}
                  placeholder="Product name (e.g. Soap)"
                  aria-label="Product name"
                />
              </div>
              <div className="col-span-5 sm:col-span-3">
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={r.sizes}
                  onChange={(e) => updateRow(r.id, { sizes: Math.max(1, Number(e.target.value) || 1) })}
                  aria-label="Pack sizes"
                />
              </div>
              <div className="col-span-5 sm:col-span-3">
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={r.variants}
                  onChange={(e) => updateRow(r.id, { variants: Math.max(1, Number(e.target.value) || 1) })}
                  aria-label="Flavours or variants"
                />
              </div>
              <div className="col-span-2 flex items-center justify-end gap-1 sm:col-span-1">
                <span className="font-mono text-sm font-semibold text-slate-800">{rowTotal}</span>
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(r.id)}
                    aria-label="Remove product row"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4">
        <Button type="button" variant="secondary" onClick={addRow}>
          <Plus className="h-4 w-4" aria-hidden />
          Add another product
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-4 rounded-2xl bg-indigo-50/70 p-5 ring-1 ring-indigo-100 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">Estimated barcodes needed</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {totalSkus} {totalSkus === 1 ? "barcode" : "barcodes"}
          </p>
          <p className="mt-0.5 text-sm text-slate-600">
            Recommended plan: <span className="font-semibold text-indigo-700">{recommended}</span>
          </p>
        </div>
        <Link href="/signup" className={buttonClass("primary", "shrink-0")}>
          Start free now
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
