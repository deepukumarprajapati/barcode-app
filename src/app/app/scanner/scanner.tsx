"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { Button, Card, Input } from "@/components/ui";
import { checkScan, type CheckResult } from "./actions";

type CameraState = "off" | "starting" | "on" | "error";

const toneBox: Record<CheckResult["tone"], string> = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-800 ring-red-200",
};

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
    return "The camera only works on HTTPS or localhost. Use the code box below, or open LabelForge over HTTPS.";
  }
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError") return "Camera access was blocked. Allow the camera in your browser settings, or type the code below.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found on this device. Type the code below.";
  if (name === "NotReadableError") return "The camera is in use by another app. Close it and try again.";
  return "The camera could not be started. Type the code below.";
}

export function Scanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  /** True while a result is on screen; the camera ignores codes until the user clicks "Scan next". */
  const pausedRef = useRef(false);
  const lastCodeRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });

  const [camera, setCamera] = useState<CameraState>("off");
  const [mirrored, setMirrored] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [current, setCurrent] = useState<CheckResult | null>(null);
  const [history, setHistory] = useState<CheckResult[]>([]);
  const [manual, setManual] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    return () => controlsRef.current?.stop();
  }, []);

  function stopCamera() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setCamera("off");
  }

  function check(text: string) {
    const clean = text.trim();
    if (!clean) return;
    pausedRef.current = true;
    startTransition(async () => {
      const result = await checkScan(clean);
      setCurrent(result);
      setHistory((h) => [result, ...h].slice(0, 10));
    });
  }

  function scanNext() {
    pausedRef.current = false;
    lastCodeRef.current = { text: "", at: 0 };
    setCurrent(null);
    setManual("");
  }

  async function startCamera() {
    setCameraError(null);
    setCamera("starting");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("No camera API", "NotSupportedError");
      const hints = new Map<DecodeHintType, unknown>([
        [DecodeHintType.POSSIBLE_FORMATS, FORMATS],
        [DecodeHintType.TRY_HARDER, true],
      ]);
      const reader = new BrowserMultiFormatReader(hints);
      if (!videoRef.current) throw new Error("Video element not ready");
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } } },
        videoRef.current,
        (result) => {
          if (!result || pausedRef.current) return;
          const text = result.getText();
          const now = Date.now();
          // Ignore the same code for 3 seconds so one label does not trigger many checks.
          if (text === lastCodeRef.current.text && now - lastCodeRef.current.at < 3000) return;
          lastCodeRef.current = { text, at: now };
          check(text);
        },
      );
      controlsRef.current = controls;
      const track = (videoRef.current.srcObject as MediaStream | null)?.getVideoTracks()[0];
      const facing = track?.getSettings?.().facingMode;
      // Front/laptop cameras feel reversed unless mirrored; rear phone cameras should not be mirrored.
      setMirrored(facing !== "environment");
      setCamera("on");
    } catch (err) {
      setCamera("error");
      setCameraError(cameraErrorMessage(err));
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
        <Card className="p-4">
          <div className="relative aspect-video overflow-hidden rounded-lg bg-slate-900">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`h-full w-full object-cover ${mirrored ? "-scale-x-100" : ""}`}
            />
            {camera !== "on" && (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-300">
                {camera === "starting" ? "Starting camera..." : "Camera is off"}
              </div>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {camera === "on" ? (
              <>
                <Button variant="secondary" onClick={stopCamera}>
                  Stop camera
                </Button>
                <Button variant="secondary" onClick={() => setMirrored((m) => !m)}>
                  Flip view
                </Button>
              </>
            ) : (
              <Button onClick={startCamera} disabled={camera === "starting"}>
                Start camera
              </Button>
            )}
            <p className="text-xs text-slate-500">Works best in good light. Hold the code 10 to 20 cm away.</p>
          </div>
          {cameraError && (
            <p className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{cameraError}</p>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Type or paste a code</h2>
          <p className="mt-1 text-sm text-slate-500">Works without a camera: a GTIN, a GS1 element string such as (01)...(10)..., or a Digital Link URL.</p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              check(manual);
            }}
          >
            <Input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="e.g. 09012345678906 or (01)09012345678906(10)BATCH1"
              className="font-mono"
              aria-label="Code to check"
            />
            <Button type="submit" disabled={pending || !manual.trim()}>
              Check
            </Button>
          </form>
        </Card>
      </div>

      <div className="space-y-6 lg:col-span-2">
        <Card>
          <h2 className="font-semibold text-slate-900">Result</h2>
          {pending && <p className="mt-4 text-sm text-slate-500">Checking...</p>}
          {!pending && !current && (
            <p className="mt-4 text-sm text-slate-500">The result appears here after each scan or check.</p>
          )}
          {!pending && current && (
            <div className="mt-4 space-y-4">
              <div className={`rounded-xl p-4 ring-1 ${toneBox[current.tone]}`}>
                <p className="font-semibold">{current.title}</p>
                <p className="mt-1 text-sm">{current.body}</p>
              </div>
              {current.details.length > 0 && (
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  {current.details.map((d) => (
                    <div key={d.label} className="contents">
                      <dt className="text-slate-500">{d.label}</dt>
                      <dd className="break-all font-mono text-slate-800">{d.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <Button onClick={scanNext} className="w-full">
                Scan next
              </Button>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Recent checks</h2>
          {history.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Nothing checked yet in this session.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {history.map((h, i) => (
                <li key={`${h.input}-${i}`} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800">{h.title}</p>
                    <p className="truncate font-mono text-xs text-slate-500">{h.input}</p>
                  </div>
                  <span
                    className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                      h.tone === "green" ? "bg-emerald-500" : h.tone === "amber" ? "bg-amber-500" : "bg-red-500"
                    }`}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
