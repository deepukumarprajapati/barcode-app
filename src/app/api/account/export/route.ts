import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";

export async function GET() {
  const session = await readSession();
  if (!session?.companyId) return new Response("Unauthorized", { status: 401 });
  const companyId = session.companyId;

  const [company, users, prefixes, products, barcodes, printJobs, scanEvents, auditLogs, reports, clientBrands] = await Promise.all([
    db.company.findUnique({ where: { id: companyId } }),
    db.user.findMany({
      where: { companyId },
      select: { id: true, name: true, email: true, role: true, consentAt: true, lastLoginAt: true, createdAt: true },
    }),
    db.gs1Prefix.findMany({ where: { companyId } }),
    db.product.findMany({ where: { companyId }, include: { batches: true, mrpChanges: true } }),
    db.barcode.findMany({ where: { companyId } }),
    db.printJob.findMany({ where: { companyId } }),
    db.scanEvent.findMany({ where: { companyId } }),
    db.auditLog.findMany({ where: { companyId } }),
    db.productReport.findMany({ where: { companyId } }),
    db.clientBrand.findMany({ where: { companyId } }),
  ]);

  await audit({ companyId, userId: session.userId, action: "account.export", entity: "company", entityId: companyId });

  const body = JSON.stringify(
    { exportedAt: new Date().toISOString(), company, users, prefixes, products, barcodes, printJobs, scanEvents, auditLogs, reports, clientBrands },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="labelforge-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
