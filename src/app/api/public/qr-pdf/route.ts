import { buildQrPayload } from "@/lib/barcode/qr-payload";
import { generateFreeQrPdf } from "@/lib/barcode/free-qr";

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Enter the QR details." }, { status: 400 });

  const payload = buildQrPayload(body);
  if (!payload.ok) return Response.json({ error: payload.errors.join(" ") }, { status: 400 });

  try {
    const scale = Math.min(8, Math.max(2, Number(body.scale) || 5));
    const pdf = await generateFreeQrPdf({
      data: payload.data,
      title: payload.title,
      summary: payload.summary,
      caption: clip(body.caption, 60),
      scale,
    });
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="qr-${payload.kind}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message || "Could not create the PDF." }, { status: 400 });
  }
}
