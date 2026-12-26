"use client";

import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { buildQrPayload, QR_KIND_LABELS, QR_KINDS, type QrKind } from "@/lib/barcode/qr-payload";

function scaleFromLevel(level: number) {
  return level + 2;
}

function previewUrl(data: string, level: number, download = false): string {
  const params = new URLSearchParams({
    s: "qrcode",
    d: data,
    f: "png",
    scale: String(scaleFromLevel(level)),
  });
  if (download) params.set("download", "1");
  return `/api/public/barcode?${params.toString()}`;
}

export function FreeQrTool() {
  const [kind, setKind] = useState<QrKind>("link");
  const [url, setUrl] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [vpa, setVpa] = useState("");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [text, setText] = useState("");
  const [caption, setCaption] = useState("");
  const [sizeLevel, setSizeLevel] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const payload = useMemo(
    () => buildQrPayload({ kind, url, phone, message, vpa, name, amount, text }),
    [kind, url, phone, message, vpa, name, amount, text],
  );
  const started =
    kind === "link"
      ? Boolean(url)
      : kind === "whatsapp"
        ? Boolean(phone || message)
        : kind === "upi"
          ? Boolean(vpa || name || amount)
          : Boolean(text);
  const ready = payload.ok;
  const qrSize = 140 + sizeLevel * 28;

  async function createPdf(): Promise<Blob | null> {
    if (!payload.ok) {
      setError(payload.errors.join(" "));
      return null;
    }
    const response = await fetch("/api/public/qr-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        url,
        phone,
        message,
        vpa,
        name,
        amount,
        text,
        caption,
        scale: scaleFromLevel(sizeLevel),
      }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({ error: "Could not create the PDF." }));
      setError(body.error ?? "Could not create the PDF.");
      return null;
    }
    return response.blob();
  }

  async function downloadPdf() {
    setBusy(true);
    setError(null);
    try {
      const blob = await createPdf();
      if (!blob) return;
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `qr-${kind}.pdf`;
      link.click();
      URL.revokeObjectURL(href);
    } catch {
      setError("Could not create the PDF.");
    } finally {
      setBusy(false);
    }
  }

  async function printPdf() {
    setBusy(true);
    setError(null);
    try {
      const blob = await createPdf();
      if (!blob) return;
      const href = URL.createObjectURL(blob);
      const frame = document.createElement("iframe");
      frame.setAttribute("aria-hidden", "true");
      frame.style.position = "fixed";
      frame.style.right = "0";
      frame.style.bottom = "0";
      frame.style.width = "0";
      frame.style.height = "0";
      frame.style.border = "0";
      frame.src = href;
      frame.onload = () => {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      };
      document.body.appendChild(frame);
      window.setTimeout(() => {
        frame.remove();
        URL.revokeObjectURL(href);
      }, 60_000);
    } catch {
      setError("Could not create the PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">QR details</h2>
          <p className="mt-1 text-sm text-slate-600">
            Choose what the QR should open, then preview it on the right. A phone camera can scan the finished code.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {QR_KINDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setKind(id);
                  setError(null);
                }}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${
                  kind === id
                    ? "bg-indigo-600 text-white ring-indigo-600"
                    : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {QR_KIND_LABELS[id]}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            {kind === "link" && (
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Website or page link</span>
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="example.com"
                  className="mt-1"
                  aria-label="Website or page link"
                />
              </label>
            )}

            {kind === "whatsapp" && (
              <>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">WhatsApp mobile number</span>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="mt-1 font-mono"
                    aria-label="WhatsApp mobile number"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Message</span>
                  <Input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Optional"
                    className="mt-1"
                    aria-label="WhatsApp message"
                  />
                </label>
              </>
            )}

            {kind === "upi" && (
              <>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">UPI ID</span>
                  <Input
                    value={vpa}
                    onChange={(e) => setVpa(e.target.value)}
                    placeholder="name@bank"
                    className="mt-1 font-mono"
                    aria-label="UPI ID"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">Payee name</span>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Optional"
                      className="mt-1"
                      aria-label="Payee name"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">Amount</span>
                    <Input
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="Optional, such as 199"
                      className="mt-1"
                      aria-label="UPI amount"
                    />
                  </label>
                </div>
              </>
            )}

            {kind === "text" && (
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Text</span>
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Any text a phone should show after scanning"
                  className="mt-1 min-h-28"
                  aria-label="QR text"
                />
              </label>
            )}

            <label className="block text-sm">
              <span className="font-medium text-slate-700">Caption on the PDF</span>
              <Input
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Optional, such as Scan to pay"
                className="mt-1"
                aria-label="Caption on the PDF"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-slate-700">QR size</span>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={sizeLevel}
                onChange={(e) => setSizeLevel(Number(e.target.value))}
                className="mt-3 w-full accent-indigo-600"
                aria-label="QR size"
              />
              <span className="mt-1 block text-xs text-slate-500">
                {sizeLevel <= 2 ? "Small" : sizeLevel === 3 ? "Medium" : "Large"}
              </span>
            </label>
          </div>

          {started && !payload.ok && <p className="mt-3 text-sm text-red-600">{payload.errors.join(" ")}</p>}
        </section>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="button" onClick={printPdf} disabled={busy || !ready} className="w-full sm:w-auto">
            <Printer className="h-4 w-4" aria-hidden />
            {busy ? "Preparing print..." : "Print"}
          </Button>
          <Button type="button" variant="secondary" onClick={downloadPdf} disabled={busy || !ready} className="w-full sm:w-auto">
            <Download className="h-4 w-4" aria-hidden />
            {busy ? "Preparing PDF..." : "Download PDF"}
          </Button>
        </div>
        {error && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
        <p className="text-xs text-slate-500">Free to use. No account needed.</p>
      </div>

      <aside className="lg:sticky lg:top-6">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">QR preview</h2>
          <p className="mt-1 text-sm text-slate-600">The preview updates as you type. Download the PNG or print the PDF.</p>

          {!started ? (
            <div className="mt-6 flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 text-center text-sm text-slate-500">
              Enter a link, WhatsApp number, UPI ID, or text to see the QR code.
            </div>
          ) : payload.ok ? (
            <div className="mt-5 rounded-2xl bg-slate-50 p-4">
              <div className="mx-auto flex flex-col items-center rounded-xl bg-white px-4 py-5 text-center ring-1 ring-slate-200">
                {caption.trim() && <p className="mb-3 text-sm font-semibold text-slate-900">{caption.trim()}</p>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl(payload.data, sizeLevel)}
                  alt="QR code preview"
                  className="object-contain"
                  style={{ width: qrSize, height: qrSize }}
                />
                <p className="mt-3 text-sm font-medium text-slate-900">{payload.title}</p>
                <p className="mt-1 break-all text-xs text-slate-500">{payload.summary}</p>
              </div>
              <a
                href={previewUrl(payload.data, sizeLevel, true)}
                className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:underline"
              >
                <Download className="h-4 w-4" aria-hidden />
                Download PNG
              </a>
            </div>
          ) : (
            <div className="mt-6 flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 text-center text-sm text-red-600">
              {payload.errors.join(" ")}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
