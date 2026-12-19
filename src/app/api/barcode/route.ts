import type { NextRequest } from "next/server";
import { renderPng, renderSvg } from "@/lib/barcode/render";
import { getSymbology, normalizeData } from "@/lib/barcode/symbologies";
import { readSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  if (!(await readSession())) return new Response("Unauthorized", { status: 401 });

  const params = request.nextUrl.searchParams;
  const sym = getSymbology(params.get("s") ?? "");
  if (!sym) return Response.json({ errors: ["Unknown barcode type"] }, { status: 400 });

  const result = normalizeData(sym.id, params.get("d") ?? "");
  if (!result.ok) return Response.json({ errors: result.errors }, { status: 400 });

  const format = params.get("f") === "png" ? "png" : "svg";
  const scale = Math.min(10, Math.max(1, Number(params.get("scale")) || 3));
  const heightMm = Math.min(60, Math.max(5, Number(params.get("h")) || 15));
  const showText = params.get("text") !== "0";
  const headers: Record<string, string> = { "Cache-Control": "private, max-age=3600" };
  if (params.get("download")) {
    headers["Content-Disposition"] = `attachment; filename="${sym.id}-${result.data.replace(/[^\w-]/g, "").slice(0, 40)}.${format}"`;
  }

  try {
    if (format === "png") {
      const png = await renderPng({ symbology: sym.id, data: result.data, scale, heightMm, showText });
      return new Response(new Uint8Array(png), { headers: { ...headers, "Content-Type": "image/png" } });
    }
    const svg = renderSvg({ symbology: sym.id, data: result.data, scale, heightMm, showText });
    return new Response(svg, { headers: { ...headers, "Content-Type": "image/svg+xml" } });
  } catch (e) {
    return Response.json({ errors: [String((e as Error).message ?? e)] }, { status: 400 });
  }
}
