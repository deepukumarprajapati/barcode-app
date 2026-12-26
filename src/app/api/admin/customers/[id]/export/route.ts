import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await readSession();
  if (!session || session.role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const { id } = await context.params;

  const [company, users, prefixes, products, barcodes, printJobs, scanEvents, auditLogs, reports, clientBrands, payments] = await Promise.all([
    db.company.findUnique({ where: { id } }),
    db.user.findMany({
      where: { companyId: id },
      select: { id: true, name: true, email: true, role: true, consentAt: true, lastLoginAt: true, createdAt: true },
    }),
    db.gs1Prefix.findMany({ where: { companyId: id } }),
    db.product.findMany({ where: { companyId: id }, include: { batches: true, mrpChanges: true } }),
    db.barcode.findMany({ where: { companyId: id } }),
    db.printJob.findMany({ where: { companyId: id } }),
    db.scanEvent.findMany({ where: { companyId: id } }),
    db.auditLog.findMany({ where: { companyId: id } }),
    db.productReport.findMany({ where: { companyId: id } }),
    db.clientBrand.findMany({ where: { companyId: id } }),
    db.payment.findMany({ where: { companyId: id } }),
  ]);
  if (!company) return new Response("Not found", { status: 404 });

  await audit({ companyId: id, userId: session.userId, action: "customer.export", entity: "company", entityId: id });

  const body = JSON.stringify(
    { exportedAt: new Date().toISOString(), company, users, prefixes, products, barcodes, printJobs, scanEvents, auditLogs, reports, clientBrands, payments },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="labelforge-customer-${id}.json"`,
    },
  });
}
