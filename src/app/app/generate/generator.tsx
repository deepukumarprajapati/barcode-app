"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Alert, Button, Card, Field, Input, Select, Textarea, buttonClass } from "@/components/ui";
import { AI_DEFINITIONS, buildElementString, parseElementString, type AiField } from "@/lib/barcode/gs1";
import { SYMBOLOGIES, getSymbology, normalizeData, type SymbologyId } from "@/lib/barcode/symbologies";
import { saveBarcode } from "./actions";

function initialFields(data: string | undefined): AiField[] {
  if (data) {
    try {
      return parseElementString(data);
    } catch {}
  }
  return [
    { ai: "01", value: "" },
    { ai: "17", value: "" },
    { ai: "10", value: "" },
  ];
}

export function Generator({ initialSymbology, initialData }: { initialSymbology?: string; initialData?: string }) {
  const [symbology, setSymbology] = useState<SymbologyId>(getSymbology(initialSymbology ?? "")?.id ?? "ean13");
  const [text, setText] = useState(initialData ?? "");
  const [fields, setFields] = useState<AiField[]>(() => initialFields(initialData));
  const [scale, setScale] = useState(3);
  const [height, setHeight] = useState(15);
  const [showText, setShowText] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<{ error?: string; success?: string } | null>(null);
  const [saving, startSave] = useTransition();

  const sym = getSymbology(symbology)!;
  const raw = sym.gs1 ? buildElementString(fields.filter((f) => f.value.trim())) : text;
  const result = useMemo(() => normalizeData(symbology, raw), [symbology, raw]);

  const query = result.ok
    ? new URLSearchParams({ s: symbology, d: result.data, scale: String(scale), h: String(height), text: showText ? "1" : "0" }).toString()
    : null;

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/barcode?${query}&f=svg`, { signal: controller.signal });
        if (!res.ok) {
          const body = await res.json().catch(() => ({ errors: ["Could not render barcode"] }));
          setServerError(body.errors?.join(", ") ?? "Could not render barcode");
          setPreview(null);
          return;
        }
        objectUrl = URL.createObjectURL(await res.blob());
        setServerError(null);
        setPreview(objectUrl);
      } catch {}
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [query]);

  function updateField(i: number, patch: Partial<AiField>) {
    setFields((prev) => prev.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-5">
        <Field label="Barcode type" name="symbology" hint={sym.hint}>
          <Select
            id="symbology"
            value={symbology}
            onChange={(e) => {
              setSymbology(e.target.value as SymbologyId);
              setSaveMsg(null);
            }}
          >
            <optgroup label="1D barcodes">
              {SYMBOLOGIES.filter((s) => s.dimension === "1D").map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="2D barcodes">
              {SYMBOLOGIES.filter((s) => s.dimension === "2D").map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          </Select>
        </Field>

        {sym.gs1 ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">GS1 Application Identifiers</p>
            {fields.map((f, i) => {
              const def = AI_DEFINITIONS.find((d) => d.ai === f.ai);
              return (
                <div key={i} className="flex gap-2">
                  <Select value={f.ai} onChange={(e) => updateField(i, { ai: e.target.value })} className="w-56 shrink-0">
                    {AI_DEFINITIONS.map((d) => (
                      <option key={d.ai} value={d.ai}>
                        ({d.ai}) {d.title}
                      </option>
                    ))}
                  </Select>
                  <Input
                    value={f.value}
                    onChange={(e) => updateField(i, { value: e.target.value })}
                    placeholder={def?.format.type === "date" ? "YYMMDD" : def?.format.type === "numeric" ? `${def.format.length} digits` : "Value"}
                    className="font-mono"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setFields((prev) => prev.filter((_, idx) => idx !== i))}
                    aria-label="Remove"
                  >
                    x
                  </Button>
                </div>
              );
            })}
            <Button type="button" variant="secondary" onClick={() => setFields((prev) => [...prev, { ai: "21", value: "" }])}>
              Add field
            </Button>
            <p className="text-xs text-slate-500">
              GTIN (01) must be 14 digits: add a leading 0 to a 13-digit GTIN. Dates use YYMMDD, for example 271231.
            </p>
          </div>
        ) : (
          <Field label="Data" name="data" hint={`Example: ${sym.example}`}>
            {sym.dimension === "2D" ? (
              <Textarea id="data" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={sym.example} />
            ) : (
              <Input id="data" value={text} onChange={(e) => setText(e.target.value)} placeholder={sym.example} className="font-mono" />
            )}
          </Field>
        )}

        <div className="grid grid-cols-3 gap-4">
          <Field label={`Scale (${scale}x)`} name="scale">
            <input type="range" min={1} max={8} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="w-full" />
          </Field>
          {sym.dimension === "1D" && (
            <Field label={`Bar height (${height} mm)`} name="height">
              <input type="range" min={5} max={40} value={height} onChange={(e) => setHeight(Number(e.target.value))} className="w-full" />
            </Field>
          )}
          {sym.dimension === "1D" && (
            <label className="flex items-center gap-2 self-end pb-1 text-sm text-slate-700">
              <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} />
              Show text
            </label>
          )}
        </div>
      </Card>

      <Card className="flex flex-col">
        <h2 className="font-semibold text-slate-900">Preview</h2>
        <div className="mt-4 flex min-h-64 flex-1 items-center justify-center rounded-lg bg-slate-50 p-6">
          {!result.ok ? (
            <ul className="space-y-1 text-sm text-slate-500">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : serverError ? (
            <p className="text-sm text-red-600">{serverError}</p>
          ) : preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Barcode preview" className="max-h-80 max-w-full" />
          ) : (
            <p className="text-sm text-slate-400">Rendering...</p>
          )}
        </div>
        {result.ok && (
          <p className="mt-3 break-all font-mono text-xs text-slate-500">Encoded data: {result.data}</p>
        )}
        {saveMsg && (
          <div className="mt-3">
            <Alert kind={saveMsg.error ? "error" : "success"}>{saveMsg.error ?? saveMsg.success}</Alert>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            aria-disabled={!query || !!serverError}
            className={buttonClass("primary", !query || serverError ? "pointer-events-none opacity-50" : "")}
            href={query ? `/api/barcode?${query}&f=png&download=1` : undefined}
          >
            Download PNG
          </a>
          <a
            aria-disabled={!query || !!serverError}
            className={buttonClass("secondary", !query || serverError ? "pointer-events-none opacity-50" : "")}
            href={query ? `/api/barcode?${query}&f=svg&download=1` : undefined}
          >
            Download SVG
          </a>
          <Button
            variant="secondary"
            disabled={!result.ok || !!serverError || saving}
            onClick={() =>
              result.ok &&
              startSave(async () => {
                setSaveMsg(await saveBarcode(symbology, result.data));
              })
            }
          >
            {saving ? "Saving..." : "Save to history"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
