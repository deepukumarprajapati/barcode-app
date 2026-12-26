"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Field, Input, Select } from "@/components/ui";
import { CODE_KINDS, type CodeKind } from "@/lib/barcode/product-codes";
import { LABEL_LAYOUTS } from "@/lib/labels/layouts";

interface ProductOption {
  id: string;
  name: string;
  gtin: string;
  batches: { id: string; batchNo: string; expiry: string | null }[];
  gaps: string[];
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
  ["fssai", "FSSAI licence"],
  ["manufacturer", "Manufacturer"],
  ["care", "Customer care"],
  ["origin", "Country of origin"],
  ["foodMark", "Veg / non-veg"],
  ["ingredients", "Ingredients"],
  ["allergens", "Allergens"],
  ["nutrition", "Nutrition"],
  ["storage", "Storage"],
] as const;

function ProductMultiSelect({
  products,
  selectedIds,
  onChange,
}: {
  products: ProductOption[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const selected = products.filter((product) => selectedIds.includes(product.id));
  const filtered = products.filter((product) =>
    `${product.name} ${product.gtin}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const label =
    selected.length === 0
      ? "Select products"
      : selected.length === 1
        ? `${selected[0].name} (${selected[0].gtin})`
        : `${selected.length} products selected`;

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  function toggle(id: string) {
    if (selectedIds.includes(id)) {
      if (selectedIds.length === 1) return;
      onChange(selectedIds.filter((item) => item !== id));
      return;
    }
    onChange([...selectedIds, id]);
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => {
            if (value) setQuery("");
            return !value;
          });
        }}
        className="flex w-full items-center justify-between rounded-xl border-0 bg-white px-3 py-2 text-left text-sm text-slate-900 shadow-xs ring-1 ring-inset ring-slate-200 hover:ring-slate-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600"
      >
        <span className="truncate">{label}</span>
        <span className="ml-2 text-slate-400" aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search product or barcode"
            aria-label="Search products"
          />
          <div className="mt-2 flex gap-2">
            <Button type="button" variant="ghost" className="px-2 py-1 text-xs" onClick={() => onChange(products.map((product) => product.id))}>
              Select all
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="px-2 py-1 text-xs"
              disabled={selectedIds.length <= 1}
              onClick={() => onChange(selectedIds.slice(0, 1))}
            >
              Clear extra products
            </Button>
          </div>
          <ul role="listbox" aria-multiselectable="true" className="mt-2 max-h-64 overflow-auto">
            {filtered.map((product) => {
              const checked = selectedIds.includes(product.id);
              return (
                <li key={product.id}>
                  <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={checked}
                      onChange={() => toggle(product.id)}
                    />
                    <span>
                      {product.name}
                      <span className="ml-1 font-mono text-xs text-slate-500">{product.gtin}</span>
                    </span>
                  </label>
                </li>
              );
            })}
            {filtered.length === 0 && <li className="px-2 py-3 text-sm text-slate-500">No matching products.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

export function LabelDesigner({
  products,
  initialProductId,
  initialBatchId,
  canExportZpl,
  canSerialize: planAllowsSerial,
}: {
  products: ProductOption[];
  initialProductId?: string;
  initialBatchId?: string;
  canExportZpl: boolean;
  canSerialize: boolean;
}) {
  const first = products.find((p) => p.id === initialProductId) ?? products[0];
  const startBatch = first.batches.find((b) => b.id === initialBatchId)?.id ?? first.batches[0]?.id ?? "";
  const [rows, setRows] = useState<Row[]>([{ productId: first.id, batchId: startBatch, copies: 10 }]);
  const [layoutId, setLayoutId] = useState("t-50x25");
  const [format, setFormat] = useState<"pdf" | "zpl">("pdf");
  const [codeKind, setCodeKind] = useState<CodeKind>("retail");
  const [serialize, setSerialize] = useState(false);
  const [show, setShow] = useState({
    name: true,
    mrp: true,
    netQty: true,
    batch: true,
    dates: true,
    company: false,
    fssai: true,
    manufacturer: true,
    care: false,
    origin: false,
    foodMark: false,
    ingredients: false,
    allergens: false,
    nutrition: false,
    storage: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ url: string | null; error: string | null; loading: boolean }>({
    url: null,
    error: null,
    loading: true,
  });

  const layout = LABEL_LAYOUTS.find((l) => l.id === layoutId)!;
  const total = rows.reduce((n, r) => n + (r.copies || 0), 0);
  const canSerialize = planAllowsSerial && (codeKind === "gs1datamatrix" || codeKind === "digitallink");
  const outputFormat = layout.kind === "sheet" ? "pdf" : format;
  const selectedIds = rows.map((row) => row.productId);

  function updateRow(i: number, patch: Partial<Row>) {
    setRows((prev) =>
      prev.map((r, idx) => {
        if (idx !== i) return r;
        return { ...r, ...patch };
      }),
    );
  }

  function setSelectedProducts(ids: string[]) {
    const unique = products.filter((product) => ids.includes(product.id)).map((product) => product.id);
    if (unique.length === 0) return;
    setRows((prev) => {
      const previous = new Map(prev.map((row) => [row.productId, row]));
      return unique.map((id) => {
        const existing = previous.get(id);
        if (existing) return existing;
        const product = products.find((item) => item.id === id)!;
        return { productId: id, batchId: product.batches[0]?.id ?? "", copies: 10 };
      });
    });
  }

  const requestBody = JSON.stringify({
    layoutId,
    format: outputFormat,
    codeKind,
    serialize: canSerialize && serialize,
    show,
    items: rows.map((r) => ({ productId: r.productId, batchId: r.batchId || undefined, copies: Math.max(1, r.copies || 1) })),
  });

  useEffect(() => {
    const controller = new AbortController();
    let url: string | null = null;
    const timer = setTimeout(async () => {
      setPreview((p) => ({ ...p, loading: true }));
      try {
        const res = await fetch("/api/labels", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...JSON.parse(requestBody), preview: true }),
          signal: controller.signal,
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({ error: "Could not build preview" }));
          setPreview({ url: null, error: body.error, loading: false });
          return;
        }
        url = URL.createObjectURL(await res.blob());
        setPreview({ url, error: null, loading: false });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setPreview({ url: null, error: "Could not build preview", loading: false });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [requestBody]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/labels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: requestBody,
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
    <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-5">
      <div className="space-y-6 xl:col-span-3">
        <Card className="space-y-4">
          <h2 className="font-semibold text-slate-900">Products</h2>
          <Field label="Select products" name="products" hint="Open the dropdown and tick every product you want to print.">
            <ProductMultiSelect products={products} selectedIds={selectedIds} onChange={setSelectedProducts} />
          </Field>
          {rows.map((row, i) => {
            const product = products.find((p) => p.id === row.productId)!;
            return (
              <div key={row.productId} className="space-y-2">
                {product.gaps.length > 0 && (
                  <Alert kind="info">
                    {product.name} is missing {product.gaps.join(", ")}. Fill these on the product before printing.
                  </Alert>
                )}
                <div className="grid gap-2 sm:grid-cols-[1fr_12rem_6rem_auto]">
                  <p className="flex items-center text-sm font-medium text-slate-900">
                    {product.name}
                    <span className="ml-2 font-mono text-xs font-normal text-slate-500">{product.gtin}</span>
                  </p>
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
                    aria-label={`Copies for ${product.name}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={rows.length === 1}
                    onClick={() => setSelectedProducts(selectedIds.filter((id) => id !== row.productId))}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            );
          })}

          <div className="border-t border-slate-100 pt-4">
            <h2 className="font-semibold text-slate-900">Printed on the label</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 2xl:grid-cols-3">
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

        <Card className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
          <Field label="Barcode" name="codeKind" hint={CODE_KINDS.find((k) => k.id === codeKind)?.hint}>
            <Select id="codeKind" value={codeKind} onChange={(e) => setCodeKind(e.target.value as CodeKind)}>
              {CODE_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </Select>
          </Field>
          {(codeKind === "gs1datamatrix" || codeKind === "digitallink") && (
            <label className="flex items-start gap-2 col-span-full text-sm text-slate-700">
              <input
                type="checkbox"
                checked={canSerialize && serialize}
                disabled={!canSerialize}
                onChange={(e) => setSerialize(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Unique serial number on every label
                <span className="block text-xs text-slate-500">
                  {canSerialize
                    ? "Enables anti-counterfeit verification when customers scan."
                    : "Included in the Enterprise plan."}
                </span>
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
              <option value="zpl" disabled={layout.kind === "sheet" || !canExportZpl}>
                {canExportZpl ? "ZPL (Zebra thermal printers, 203 dpi)" : "ZPL (Business plan)"}
              </option>
            </Select>
          </Field>
        </Card>
      </div>

      <Card className="space-y-4 lg:sticky lg:top-24 xl:col-span-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold text-slate-900">Print preview</h2>
          {preview.loading && <span className="text-xs font-medium text-indigo-600">Updating...</span>}
        </div>
        <p className="-mt-3 text-xs text-slate-500">
          {layout.sheet ? "First A4 sheet" : rows.length > 1 ? "One label per product" : "One label"}, exactly as it
          will print. {layout.name}.
        </p>
        <div className="flex justify-center rounded-xl bg-slate-100 p-3">
          {preview.error ? (
            <div className="py-10">
              <Alert kind="error">{preview.error}</Alert>
            </div>
          ) : preview.url ? (
            <iframe
              key={preview.url}
              src={`${preview.url}#toolbar=0&navpanes=0&view=Fit`}
              title="Label print preview"
              className="max-w-full rounded-lg border border-slate-200 bg-white shadow-sm"
              style={
                layout.sheet
                  ? {
                      aspectRatio: `${layout.sheet.pageWidth} / ${layout.sheet.pageHeight}`,
                      height: "min(calc(100vh - 22rem), 560px)",
                      minHeight: 300,
                      width: "auto",
                    }
                  : {
                      aspectRatio: `${layout.labelWidth} / ${layout.labelHeight * Math.min(rows.length, 2)}`,
                      width: "100%",
                      maxHeight: "calc(100vh - 22rem)",
                    }
              }
            />
          ) : (
            <div className="py-16 text-sm text-slate-500">Building preview...</div>
          )}
        </div>
        {!layout.sheet && rows.length > 2 && (
          <p className="text-xs text-slate-500">Scroll inside the preview to see every product.</p>
        )}
        {error && <Alert kind="error">{error}</Alert>}
        <Button className="w-full" onClick={generate} disabled={busy || total < 1}>
          {busy ? "Generating..." : `Generate ${total.toLocaleString("en-IN")} ${total === 1 ? "label" : "labels"}`}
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
