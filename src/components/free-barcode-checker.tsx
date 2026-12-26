"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { ScanLine, X } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { inspectBarcode } from "@/lib/barcode/inspect";

const FORMATS = [
  BarcodeFormat.QR_CODE,
  BarcodeFormat.DATA_MATRIX,
  BarcodeFormat.CODE_128,
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.ITF,
];

function cameraErrorMessage(err: unknown): string {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "Camera requires HTTPS or localhost. Type the barcode number instead.";
  }
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError") return "Camera permission was denied. Allow camera access or type the barcode number.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera found on this device. Type the barcode number instead.";
  return "Could not start the camera. Type the barcode number instead.";
}

const TYPE_LABELS = {
  ean13: "EAN-13",
  ean8: "EAN-8",
  upca: "UPC-A",
  itf14: "ITF-14",
  code128: "Code 128",
  qrcode: "QR Code",
} as const;

function previewUrl(symbology: string, data: string): string {
  const params = new URLSearchParams({ s: symbology, d: data, f: "png", scale: "3", h: "16" });
  return `/api/public/barcode?${params.toString()}`;
}

export function FreeBarcodeChecker() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [mirrored, setMirrored] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const result = inspectBarcode(code);

  useEffect(() => {
    return () => controlsRef.current?.stop();
  }, []);

  function stopCamera() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
    setStarting(false);
  }

  async function startCamera() {
    setCameraError(null);
    setScanning(true);
    setStarting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("No camera API", "NotSupportedError");
      const hints = new Map<DecodeHintType, unknown>([
        [DecodeHintType.POSSIBLE_FORMATS, FORMATS],
        [DecodeHintType.TRY_HARDER, true],
      ]);
      const reader = new BrowserMultiFormatReader(hints);
      await new Promise((r) => setTimeout(r, 50));
      if (!videoRef.current) throw new Error("Video not ready");
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } } },
        videoRef.current,
        (scan) => {
          if (!scan) return;
          setCode(scan.getText());
          stopCamera();
        },
      );
      controlsRef.current = controls;
      const track = (videoRef.current.srcObject as MediaStream | null)?.getVideoTracks()[0];
      const facing = track?.getSettings?.().facingMode;
      setMirrored(facing !== "environment");
      setStarting(false);
    } catch (err) {
      setScanning(false);
      setStarting(false);
      setCameraError(cameraErrorMessage(err));
    }
  }

  return (
    <section>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Barcode number</span>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="8901207040337"
              className="mt-1 font-mono"
              aria-label="Barcode number to check"
            />
          </label>

          <div className="mt-4 flex flex-wrap gap-3">
            {scanning ? (
              <Button type="button" variant="secondary" onClick={stopCamera}>
                <X className="h-4 w-4" aria-hidden />
                Stop camera
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={startCamera}>
                <ScanLine className="h-4 w-4" aria-hidden />
                Scan
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => setCode("8901207040337")}>
              Try 8901207040337
            </Button>
          </div>

          {scanning && (
            <div className="relative mt-4 overflow-hidden rounded-2xl bg-slate-950">
              <video
                ref={videoRef}
                className={`aspect-video w-full object-cover ${mirrored ? "-scale-x-100" : ""}`}
                muted
                playsInline
              />
              {starting && (
                <p className="absolute inset-0 flex items-center justify-center text-sm text-white">Starting camera...</p>
              )}
            </div>
          )}
          {cameraError && <p className="mt-3 text-sm text-red-600">{cameraError}</p>}
        </div>

        <aside className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-lg font-semibold text-slate-900">Check result</h3>
          {!result ? (
            <div className="mt-5 flex min-h-56 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 text-center text-sm text-slate-500">
              Enter a barcode number to see the type and check digit.
            </div>
          ) : result.ok ? (
            <div className="mt-4 space-y-4">
              <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200">
                <p className="font-semibold">{result.title}</p>
                <p className="mt-1">{result.summary}</p>
              </div>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Barcode type</dt>
                  <dd className="font-medium text-slate-900">{result.title.includes("GS1") ? result.title : TYPE_LABELS[result.symbology]}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Completed number</dt>
                  <dd className="font-mono font-medium text-slate-900">{result.data}</dd>
                </div>
              </dl>
              {result.notes.length > 0 && (
                <ul className="space-y-1 text-sm text-slate-600">
                  {result.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              )}
              <div className="flex justify-center rounded-2xl bg-slate-50 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl(result.symbology, result.data)} alt={`Barcode ${result.data}`} className="max-h-36 max-w-full object-contain" />
              </div>
              {result.lookupGtin && (
                <Link href={`/summary/${result.lookupGtin}`} className="inline-flex text-sm font-medium text-indigo-600 hover:underline">
                  Look up this product
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
                <p className="font-semibold">{result.title}</p>
                <p className="mt-1">{result.errors.join(" ")}</p>
              </div>
              {result.corrected && (
                <p className="text-sm text-slate-700">
                  Corrected number: <span className="font-mono font-medium">{result.corrected}</span>
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
