"use client";

import { useState } from "react";
import { Alert, Button, Card, Field, Input, Select } from "@/components/ui";
import { CODE_KINDS, type CodeKind } from "@/lib/barcode/product-codes";
import { LABEL_LAYOUTS } from "@/lib/labels/layouts";

interface ProductOption {
  id: string;
  name: string;
  gtin: string;
  batches: { id: string; batchNo: string; expiry: string | null }[];
}

interface Row {
  productId: string;
  batchId: string;
  copies: number;
}

const SHOW_OPTIONS = [
  ["name", "Product name"],
  ["mrp", "MRP"],
  ["netQty", "Net quantity"],
  ["batch", "Batch no."],
  ["dates", "Mfg / expiry"],
  ["company", "Company name"],
] as const;

export function LabelDesigner({ products, initialProductId }: { products: ProductOption[]; initialProductId?: string }) {
  const first = products.find((p) => p.id === initialProductId) ?? products[0];
  const [rows, setRows] = useState<Row[]>([{ productId: first.id, batchId: first.batches[0]?.id ?? "", copies: 10 }]);
  const [layoutId, setLayoutId] = useState("t-50x25");
  const [format, setFormat] = useState<"pdf" | "zpl">("pdf");
  const [codeKind, setCodeKind] = useState<CodeKind>("retail");
  const [serialize, setSerialize] = useState(false);
  const [show, setShow] = useState({ name: true, mrp: true, netQty: true, batch: true, dates: true, company: false });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const layout = LABEL_LAYOUTS.find((l) => l.id === layoutId)!;
  const total = rows.reduce((n, r) => n + (r.copies || 0), 0);
  const canSerialize = codeKind === "gs1datamatrix" || codeKind === "digitallink";
  const outputFormat = layout.kind === "sheet" ? "pdf" : format;

  function updateRow(i: number, patch: Partial<Row>) {
    setRows((prev) =>
      prev.map((r, idx) => {
        if (idx !== i) return r;
        const next = { ...r, ...patch };
        if (patch.productId) next.batchId = products.find((p) => p.id === patch.productId)?.batches[0]?.id ?? "";
        return next;
      }),
    );
  }

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/labels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          layoutId,
          format: outputFormat,
          codeKind,
          serialize: canSerialize && serialize,
          show,
          items: rows.map((r) => ({ productId: r.productId, batchId: r.batchId || undefined, copies: r.copies })),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: "Could not generate labels" }));
        setError(body.error);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] ?? `labels.${outputFormat}`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="space-y-4 lg:col-span-2">
        <h2 className="font-semibold text-slate-900">Products</h2>
        {rows.map((row, i) => {
          const product = products.find((p) => p.id === row.productId)!;
          return (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_12rem_6rem_auto]">
              <Select value={row.productId} onChange={(e) => updateRow(i, { productId: e.target.value })}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.gtin})
                  </option>
                ))}
              </Select>
              <Select value={row.batchId} onChange={(e) => updateRow(i, { batchId: e.target.value })}>
                <option value="">No batch</option>
                {product.batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNo}
                    {b.expiry ? ` (exp ${b.expiry})` : ""}
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                min={1}
                max={5000}
                value={row.copies}
                onChange={(e) => updateRow(i, { copies: Number(e.target.value) })}
                aria-label="Copies"
              />
              <Button
                type="button"
                variant="ghost"
                disabled={rows.length === 1}
                onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}
              >
                Remove
              </Button>
            </div>
          );
        })}
        <Button
          type="button"
          variant="secondary"
          onClick={() => setRows((prev) => [...prev, { productId: products[0].id, batchId: products[0].batches[0]?.id ?? "", copies: 10 }])}
        >
          Add another product
        </Button>

        <div className="border-t border-slate-100 pt-4">
          <h2 className="font-semibold text-slate-900">Printed on the label</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SHOW_OPTIONS.map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={show[key]} onChange={(e) => setShow((s) => ({ ...s, [key]: e.target.checked }))} />
                {label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Packaged goods in India usually need MRP, net quantity, manufacturing date and manufacturer details under
            the Legal Metrology (Packaged Commodities) Rules. Check the rules for your product category.
          </p>
        </div>
      </Card>

      <Card className="space-y-4">
        <Field label="Barcode" name="codeKind" hint={CODE_KINDS.find((k) => k.id === codeKind)?.hint}>
          <Select id="codeKind" value={codeKind} onChange={(e) => setCodeKind(e.target.value as CodeKind)}>
            {CODE_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </Select>
        </Field>
        {canSerialize && (
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={serialize} onChange={(e) => setSerialize(e.target.checked)} className="mt-0.5" />
            <span>
              Unique serial number on every label
              <span className="block text-xs text-slate-500">Enables anti-counterfeit verification when customers scan.</span>
            </span>
          </label>
        )}
        <Field label="Label size" name="layout">
          <Select id="layout" value={layoutId} onChange={(e) => setLayoutId(e.target.value)}>
            <optgroup label="Thermal printers">
              {LABEL_LAYOUTS.filter((l) => l.kind === "thermal").map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="A4 label sheets">
              {LABEL_LAYOUTS.filter((l) => l.kind === "sheet").map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </optgroup>
          </Select>
        </Field>
        <Field label="Output" name="format">
          <Select id="format" value={outputFormat} onChange={(e) => setFormat(e.target.value as "pdf" | "zpl")}>
            <option value="pdf">PDF (any printer)</option>
            <option value="zpl" disabled={layout.kind === "sheet"}>
              ZPL (Zebra thermal printers, 203 dpi)
            </option>
          </Select>
        </Field>
        {error && <Alert kind="error">{error}</Alert>}
        <Button className="w-full" onClick={generate} disabled={busy || total < 1}>
          {busy ? "Generating..." : `Generate ${total.toLocaleString("en-IN")} labels`}
        </Button>
        {layout.sheet && (
          <p className="text-xs text-slate-500">
            {Math.ceil(total / (layout.sheet.columns * layout.sheet.rows))} A4 sheets. Print at 100% scale (actual size).
          </p>
        )}
      </Card>
    </div>
  );
}
