"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { Download, Printer, Trash2, X } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { FREE_SYMBOLOGIES, resolveFreeBarcode, type FreeSymbology } from "@/lib/barcode/detect";
import { LABEL_LAYOUTS } from "@/lib/labels/layouts";

type Row = {
  id: number;
  code: string;
  name: string;
  brand: string;
  mrp: string;
  quantity: string;
  copies: number;
};

type BarcodeType = "auto" | FreeSymbology;

const TYPE_LABELS: Record<BarcodeType, string> = {
  auto: "Auto",
  ean13: "EAN-13",
  ean8: "EAN-8",
  upca: "UPC-A",
  itf14: "ITF-14",
  code128: "Code 128",
  qrcode: "QR Code",
};

function emptyRow(id: number, code = ""): Row {
  return { id, code, name: "", brand: "", mrp: "", quantity: "", copies: 1 };
}

function resolveCode(code: string, symbology: BarcodeType) {
  return resolveFreeBarcode(code, symbology);
}

function codeKey(code: string, symbology: BarcodeType): string {
  const raw = code.trim();
  if (!raw) return "";
  const resolved = resolveCode(raw, symbology);
  return resolved.ok ? resolved.data : raw;
}

function duplicateKeys(rows: Row[], symbology: BarcodeType): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const row of rows) {
    const key = codeKey(row.code, symbology);
    if (!key) continue;
    if (seen.has(key)) duplicates.add(key);
    else seen.add(key);
  }
  return duplicates;
}

function splitCodes(value: string): string[] {
  return value
    .split(/\r?\n|,|\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function sizeFromLevel(level: number) {
  return { scale: level + 1, heightMm: 8 + level * 3 };
}

function copiesOf(value: number) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(50, Math.max(1, Math.floor(value)));
}

function previewUrl(code: string, symbology: BarcodeType, level: number, download = false): string | null {
  const resolved = resolveCode(code, symbology);
  if (!resolved.ok) return null;
  const size = sizeFromLevel(level);
  const params = new URLSearchParams({
    s: resolved.symbology,
    d: resolved.data,
    f: "png",
    scale: String(size.scale),
    h: String(size.heightMm),
  });
  if (download) params.set("download", "1");
  return `/api/public/barcode?${params.toString()}`;
}

export function FreeBarcodeTool() {
  const [rows, setRows] = useState<Row[]>([]);
  const [chips, setChips] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [symbology, setSymbology] = useState<BarcodeType>("auto");
  const [sizeLevel, setSizeLevel] = useState(3);
  const [printSize, setPrintSize] = useState("a4-8");
  const [startAt, setStartAt] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pasteError, setPasteError] = useState<string | null>(null);

  const duplicates = useMemo(() => duplicateKeys(rows, symbology), [rows, symbology]);
  const ready = useMemo(
    () =>
      rows.filter((row) => {
        const key = codeKey(row.code, symbology);
        return Boolean(key && resolveCode(row.code, symbology).ok && !duplicates.has(key));
      }),
    [rows, duplicates, symbology],
  );

  function update(id: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function addChips(raw: string): string[] {
    const incoming = splitCodes(raw);
    if (incoming.length === 0) return chips;

    const next = [...chips];
    const seen = new Set(next.map((code) => codeKey(code, symbology)));
    let duplicate = false;
    for (const code of incoming) {
      if (next.length >= 40) break;
      const key = codeKey(code, symbology);
      if (seen.has(key)) {
        duplicate = true;
        continue;
      }
      seen.add(key);
      next.push(code);
    }
    setChips(next);
    setPasteError(duplicate ? "Each barcode number can be used only once." : null);
    return next;
  }

  function onChipKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (!draft.trim()) return;
      addChips(draft);
      setDraft("");
      return;
    }
    if (event.key === "Backspace" && !draft && chips.length > 0) {
      setChips((prev) => prev.slice(0, -1));
      setPasteError(null);
    }
  }

  function applyPaste() {
    const codes = addChips(draft);
    setDraft("");
    if (codes.length === 0) {
      setPasteError("Add at least one barcode number.");
      return;
    }

    setRows((prev) => {
      const byKey = new Map(prev.map((row) => [codeKey(row.code, symbology), row]));
      return codes.map((code, index) => {
        const existing = byKey.get(codeKey(code, symbology));
        return existing ? { ...existing, code } : emptyRow(index + 1, code);
      });
    });
    setError(null);
  }

  async function createSheetPdf(): Promise<Blob | null> {
    if (duplicates.size > 0) {
      setError("Each barcode number can be used only once.");
      return null;
    }
    const size = sizeFromLevel(sizeLevel);
    const response = await fetch("/api/public/barcode-sheet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scale: size.scale,
        heightMm: size.heightMm,
        printSize,
        startAt,
        items: ready.map((row) => ({
          code: row.code,
          symbology,
          name: row.name,
          brand: row.brand,
          mrp: row.mrp,
          quantity: row.quantity,
          copies: copiesOf(row.copies),
        })),
      }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({ error: "Could not create the PDF." }));
      setError(body.error ?? "Could not create the PDF.");
      return null;
    }
    return response.blob();
  }

  async function downloadSheet() {
    setBusy(true);
    setError(null);
    try {
      const blob = await createSheetPdf();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `barcodes-${printSize}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not create the PDF.");
    } finally {
      setBusy(false);
    }
  }

  async function printSheet() {
    setBusy(true);
    setError(null);
    try {
      const blob = await createSheetPdf();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const frame = document.createElement("iframe");
      frame.setAttribute("aria-hidden", "true");
      frame.style.position = "fixed";
      frame.style.right = "0";
      frame.style.bottom = "0";
      frame.style.width = "0";
      frame.style.height = "0";
      frame.style.border = "0";
      frame.src = url;
      frame.onload = () => {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      };
      document.body.appendChild(frame);
      window.setTimeout(() => {
        frame.remove();
        URL.revokeObjectURL(url);
      }, 60_000);
    } catch {
      setError("Could not create the PDF.");
    } finally {
      setBusy(false);
    }
  }

  const previewWidth = 140 + sizeLevel * 36;
  const printLayout = LABEL_LAYOUTS.find((layout) => layout.id === printSize) ?? LABEL_LAYOUTS[LABEL_LAYOUTS.length - 1];
  const compactPrint = printLayout.labelHeight < 30;
  const printPreviewWidth = Math.min(340, Math.max(compactPrint ? 220 : 250, printLayout.labelWidth * 2.8));
  const labelsPerSheet = printLayout.sheet ? printLayout.sheet.columns * printLayout.sheet.rows : 1;
  const sheetStart = printLayout.sheet ? Math.min(labelsPerSheet, Math.max(1, startAt)) : 1;
  const labelCount = ready.reduce((sum, row) => sum + copiesOf(row.copies), 0);
  const sheetSlots = printLayout.sheet
    ? Array.from({ length: labelsPerSheet }, (_, index) => {
        const printedIndex = index - (sheetStart - 1);
        if (printedIndex < 0) return { kind: "used" as const, label: "Used" };
        let remaining = printedIndex;
        for (const row of ready) {
          const copies = copiesOf(row.copies);
          if (remaining < copies) return { kind: "label" as const, label: row.code.trim() || String(index + 1) };
          remaining -= copies;
        }
        return { kind: "empty" as const, label: "" };
      })
    : [];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">Barcode details</h2>
          <p className="mt-1 text-sm text-slate-600">
            Type a barcode and press Enter to add it as a chip. One type, barcode size, and print size apply to every barcode.
          </p>

          <div className="mt-4 flex min-h-12 flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-inset ring-slate-200 focus-within:ring-2 focus-within:ring-indigo-600">
            {chips.map((code) => (
              <span key={code} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 font-mono text-sm text-indigo-800">
                {code}
                <button
                  type="button"
                  onClick={() => {
                    setChips((prev) => prev.filter((item) => codeKey(item, symbology) !== codeKey(code, symbology)));
                    setPasteError(null);
                  }}
                  className="rounded-full p-0.5 text-indigo-500 hover:bg-indigo-100 hover:text-indigo-800"
                  aria-label={`Remove ${code}`}
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </span>
            ))}
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onChipKeyDown}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text");
                if (!text.trim()) return;
                e.preventDefault();
                addChips(text);
                setDraft("");
              }}
              placeholder={chips.length === 0 ? "8901207040337" : "Add another barcode"}
              className="min-w-40 flex-1 border-0 bg-transparent py-1 font-mono text-sm text-slate-900 outline-none placeholder:text-slate-400"
              aria-label="Barcode number"
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Barcode type</span>
              <Select value={symbology} onChange={(e) => setSymbology(e.target.value as BarcodeType)} className="mt-1">
                <option value="auto">Auto</option>
                {FREE_SYMBOLOGIES.map((id) => (
                  <option key={id} value={id}>
                    {TYPE_LABELS[id]}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Barcode size</span>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={sizeLevel}
                onChange={(e) => setSizeLevel(Number(e.target.value))}
                className="mt-3 w-full accent-indigo-600"
                aria-label="Barcode size"
              />
              <span className="mt-1 block text-xs text-slate-500">
                {sizeLevel <= 2 ? "Small" : sizeLevel === 3 ? "Medium" : "Large"}
              </span>
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Print size</span>
              <Select
                value={printSize}
                onChange={(e) => {
                  setPrintSize(e.target.value);
                  setStartAt(1);
                }}
                className="mt-1"
              >
                <optgroup label="Thermal printers">
                  {LABEL_LAYOUTS.filter((layout) => layout.kind === "thermal").map((layout) => (
                    <option key={layout.id} value={layout.id}>
                      {layout.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="A4 label sheets">
                  {LABEL_LAYOUTS.filter((layout) => layout.kind === "sheet").map((layout) => (
                    <option key={layout.id} value={layout.id}>
                      {layout.name}
                    </option>
                  ))}
                </optgroup>
              </Select>
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Start from label</span>
              <Select
                value={String(sheetStart)}
                onChange={(e) => setStartAt(Number(e.target.value))}
                className="mt-1"
                disabled={!printLayout.sheet}
                aria-label="Start from label"
              >
                {Array.from({ length: labelsPerSheet }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    Label {index + 1}
                  </option>
                ))}
              </Select>
              <span className="mt-1 block text-xs text-slate-500">
                {printLayout.sheet
                  ? "Use this when the first labels on the sheet are already used."
                  : "Thermal labels print one per page."}
              </span>
            </label>
          </div>

          <Button
            type="button"
            variant="secondary"
            className="mt-4"
            onClick={applyPaste}
            disabled={chips.length === 0 && !draft.trim()}
          >
            Generate barcode
          </Button>
          {pasteError && (
            <p className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 ring-1 ring-red-200">{pasteError}</p>
          )}
        </section>

        {rows.map((row, index) => {
          const resolved = row.code.trim() ? resolveCode(row.code, symbology) : null;
          const key = codeKey(row.code, symbology);
          const isDuplicate = Boolean(key && duplicates.has(key));
          return (
            <section key={row.id} className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">Product {index + 1}</h2>
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  Remove
                </button>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm sm:col-span-2">
                  <span className="font-medium text-slate-700">Barcode number</span>
                  <Input
                    value={row.code}
                    onChange={(e) => update(row.id, { code: e.target.value })}
                    className="mt-1 font-mono"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Product name</span>
                  <Input value={row.name} onChange={(e) => update(row.id, { name: e.target.value })} placeholder="Optional" className="mt-1" />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Brand</span>
                  <Input value={row.brand} onChange={(e) => update(row.id, { brand: e.target.value })} placeholder="Optional" className="mt-1" />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">MRP</span>
                  <Input value={row.mrp} onChange={(e) => update(row.id, { mrp: e.target.value })} placeholder="Optional" className="mt-1" />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Quantity</span>
                  <Input value={row.quantity} onChange={(e) => update(row.id, { quantity: e.target.value })} placeholder="Optional, such as 950 g" className="mt-1" />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Copies</span>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={row.copies}
                    onChange={(e) => update(row.id, { copies: copiesOf(Number(e.target.value)) })}
                    className="mt-1"
                  />
                </label>
              </div>
              {resolved && !resolved.ok && <p className="mt-3 text-sm text-red-600">{resolved.errors.join(", ")}</p>}
              {isDuplicate && <p className="mt-3 text-sm text-red-600">This barcode number is already in the list.</p>}
            </section>
          );
        })}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="button" onClick={printSheet} disabled={busy || ready.length === 0 || duplicates.size > 0 || labelCount > 200} className="w-full sm:w-auto">
            <Printer className="h-4 w-4" aria-hidden />
            {busy ? "Preparing print..." : `Print (${labelCount})`}
          </Button>
          <Button type="button" variant="secondary" onClick={downloadSheet} disabled={busy || ready.length === 0 || duplicates.size > 0 || labelCount > 200} className="w-full sm:w-auto">
            <Download className="h-4 w-4" aria-hidden />
            {busy ? "Preparing PDF..." : `Download all as PDF (${labelCount})`}
          </Button>
        </div>
        {error && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
        {labelCount > 200 && (
          <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 ring-1 ring-red-200">You can print up to 200 labels at a time.</p>
        )}
        <p className="text-xs text-slate-500">Free to use. Up to 40 barcodes and 200 labels in one PDF. No account needed.</p>
      </div>

      <aside className="lg:sticky lg:top-6">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Preview</h2>
              <p className="mt-1 text-sm text-slate-600">Name, brand, barcode size, and print size update here as you change them.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{labelCount} labels</span>
          </div>

          {rows.length === 0 ? (
            <div className="mt-6 flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 text-center text-sm text-slate-500">
              Add barcode numbers and choose Generate barcode to see the preview.
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {printLayout.sheet && (
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">First sheet, starting at label {sheetStart}</p>
                  <div
                    className="mt-3 grid gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${printLayout.sheet.columns}, minmax(0, 1fr))` }}
                  >
                    {sheetSlots.map((slot, index) => (
                      <div
                        key={index}
                        className={`flex min-h-10 items-center justify-center rounded-md px-1 text-center text-[10px] font-medium ${
                          slot.kind === "used"
                            ? "bg-slate-200 text-slate-500"
                            : slot.kind === "label"
                              ? "bg-white text-slate-800 ring-1 ring-indigo-200"
                              : "bg-white text-slate-300 ring-1 ring-slate-200"
                        }`}
                      >
                        {slot.kind === "label" ? slot.label.slice(-6) : slot.label || index + 1}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {rows.map((row) => {
                const resolved = row.code.trim() ? resolveCode(row.code, symbology) : null;
                const key = codeKey(row.code, symbology);
                const isDuplicate = Boolean(key && duplicates.has(key));
                const src = isDuplicate ? null : previewUrl(row.code, symbology, sizeLevel);
                return (
                  <div key={row.id} className="rounded-2xl bg-slate-50 p-4">
                    <p className="mb-2 text-center text-xs font-medium text-slate-500">{printLayout.name}</p>
                    <div
                      className="mx-auto flex flex-col items-center justify-center rounded-xl bg-white px-3 py-3 text-center ring-1 ring-slate-200"
                      style={{
                        width: printPreviewWidth,
                        minHeight: Math.max(compactPrint ? 132 : 160, printPreviewWidth * (printLayout.labelHeight / printLayout.labelWidth)),
                      }}
                    >
                      {row.name.trim() && (
                        <p className={`font-semibold text-slate-900 ${compactPrint ? "text-sm" : "text-base"}`}>{row.name.trim()}</p>
                      )}
                      {row.brand.trim() && <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">{row.brand.trim()}</p>}
                      {(row.mrp.trim() || row.quantity.trim()) && (
                        <p className="mt-1 whitespace-nowrap text-xs text-slate-600 sm:text-sm">
                          {[row.mrp.trim() ? `MRP Rs. ${row.mrp.trim()}` : "", row.quantity.trim()].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      {src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={src}
                          alt={`Preview of ${row.code}`}
                          className="mt-3 max-w-full object-contain"
                          style={{ width: Math.min(previewWidth, printPreviewWidth - 28) }}
                        />
                      ) : (
                        <p className="mt-3 text-sm text-red-600">
                          {isDuplicate ? "Duplicate barcode" : resolved && !resolved.ok ? resolved.errors.join(", ") : "Enter a valid barcode"}
                        </p>
                      )}
                      {resolved?.ok && (
                        <p className="mt-2 text-xs text-slate-500">
                          {TYPE_LABELS[resolved.symbology]} · {resolved.data}
                        </p>
                      )}
                    </div>
                    {src && (
                      <a
                        href={previewUrl(row.code, symbology, sizeLevel, true) ?? src}
                        className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:underline"
                      >
                        <Download className="h-4 w-4" aria-hidden />
                        Download PNG
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
