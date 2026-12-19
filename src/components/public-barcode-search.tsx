"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { Search, ScanLine, X, FlipHorizontal2, Loader2 } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { parseScan } from "@/lib/barcode/scan-parse";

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

export function PublicBarcodeSearch({ initialCode = "" }: { initialCode?: string }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);

  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [mirrored, setMirrored] = useState(false);

  useEffect(() => {
    return () => controlsRef.current?.stop();
  }, []);

  function stopCamera() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
    setStarting(false);
  }

  function navigateToCode(raw: string) {
    setError(null);
    const trimmed = raw.trim();
    if (!trimmed) return;

    // Allow plain digits (8-14) or any GS1/Digital Link string.
    const parsed = parseScan(trimmed);
    if (parsed.gtin) {
      stopCamera();
      const params = new URLSearchParams();
      if (parsed.batch) params.set("batch", parsed.batch);
      if (parsed.serial) params.set("serial", parsed.serial);
      const qs = params.toString();
      router.push(`/summary/${parsed.gtin}${qs ? `?${qs}` : ""}`);
      return;
    }

    // Fallback: if the user typed digits that failed check-digit, still show a clear error.
    setError(parsed.error ?? "Enter a valid barcode number (EAN-13, GTIN-14, or GS1 code).");
  }

  async function startCamera() {
    setError(null);
    setScanning(true);
    setStarting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("No camera API", "NotSupportedError");
      const hints = new Map<DecodeHintType, unknown>([
        [DecodeHintType.POSSIBLE_FORMATS, FORMATS],
        [DecodeHintType.TRY_HARDER, true],
      ]);
      const reader = new BrowserMultiFormatReader(hints);
      // Wait a tick for the video element to mount.
      await new Promise((r) => setTimeout(r, 50));
      if (!videoRef.current) throw new Error("Video not ready");
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } } },
        videoRef.current,
        (result) => {
          if (!result) return;
          navigateToCode(result.getText());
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
      setError(cameraErrorMessage(err));
    }
  }

  return (
    <div className="rounded-3xl bg-white p-3 shadow-2xl shadow-indigo-900/10 ring-1 ring-slate-200 sm:p-4">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          navigateToCode(code);
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter barcode number"
            className="h-12 pl-10 font-mono text-base"
            aria-label="Barcode ID"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={!code.trim()} className="h-12 flex-1 px-6 sm:flex-none">
            Find product
          </Button>
          {scanning ? (
            <Button type="button" variant="secondary" onClick={stopCamera} className="h-12 px-4" aria-label="Stop camera">
              <X className="h-4 w-4" aria-hidden />
              <span className="sr-only sm:not-sr-only">Stop</span>
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={startCamera} className="h-12 px-4">
              <ScanLine className="h-4 w-4" aria-hidden />
              Scan
            </Button>
          )}
        </div>
      </form>

      {error && (
        <p className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 ring-1 ring-red-200">{error}</p>
      )}

      {scanning && (
        <div className="mt-3 overflow-hidden rounded-2xl bg-slate-900">
          <div className="relative">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`aspect-video w-full object-cover ${mirrored ? "-scale-x-100" : ""}`}
            />
            {/* Scan-area frame */}
            {!starting && (
              <div className="pointer-events-none absolute inset-x-[15%] inset-y-[20%] rounded-2xl border-2 border-white/70 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
            )}
            {starting && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Starting camera...
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs text-slate-300">
            <span>Hold the code inside the frame, 10 to 20 cm away.</span>
            <button
              type="button"
              onClick={() => setMirrored((m) => !m)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-medium text-white hover:bg-white/10"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden />
              Flip view
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
