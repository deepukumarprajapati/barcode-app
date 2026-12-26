import { readSession } from "@/lib/session";
import { db } from "@/lib/db";

function csvCell(value: string | null | undefined): string {
  const text = value ?? "";
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function GET() {
  const session = await readSession();
  if (!session?.companyId) return new Response("Unauthorized", { status: 401 });

  const scans = await db.scanEvent.findMany({
    where: { companyId: session.companyId },
    orderBy: { createdAt: "desc" },
    take: 5000,
    include: { product: { select: { name: true, gtin: true } }, batch: { select: { batchNo: true } } },
  });

  const header = ["time", "product", "gtin", "batch", "serial", "city", "region", "country"];
  const rows = scans.map((s) =>
    [s.createdAt.toISOString(), s.product.name, s.product.gtin, s.batch?.batchNo ?? "", s.serial ?? "", s.city ?? "", s.region ?? "", s.country ?? ""]
      .map(csvCell)
      .join(","),
  );
  return new Response([header.join(","), ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="scans-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
