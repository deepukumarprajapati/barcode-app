import type { NextRequest } from "next/server";
import { resolveFreeBarcode } from "@/lib/barcode/detect";
import { renderPng, renderSvg } from "@/lib/barcode/render";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const requested = params.get("s") ?? "auto";
  const raw = (params.get("d") ?? "").slice(0, requested === "qrcode" ? 800 : 200);
  const resolved = resolveFreeBarcode(raw, requested);
  if (!resolved.ok) return Response.json({ errors: resolved.errors }, { status: 400 });

  const format = params.get("f") === "svg" ? "svg" : "png";
  const scale = Math.min(8, Math.max(1, Number(params.get("scale")) || 3));
  const heightMm = Math.min(40, Math.max(8, Number(params.get("h")) || 16));
  const headers: Record<string, string> = { "Cache-Control": "public, max-age=3600" };
  if (params.get("download")) {
    const safe = resolved.data.replace(/[^\w-]/g, "").slice(0, 40) || "barcode";
    headers["Content-Disposition"] = `attachment; filename="${resolved.symbology}-${safe}.${format}"`;
  }

  try {
    if (format === "svg") {
      const svg = renderSvg({ symbology: resolved.symbology, data: resolved.data, scale, heightMm, showText: true });
      return new Response(svg, { headers: { ...headers, "Content-Type": "image/svg+xml" } });
    }
    const png = await renderPng({ symbology: resolved.symbology, data: resolved.data, scale, heightMm, showText: true });
    return new Response(new Uint8Array(png), { headers: { ...headers, "Content-Type": "image/png" } });
  } catch (e) {
    return Response.json({ errors: [String((e as Error).message ?? e)] }, { status: 400 });
  }
}
