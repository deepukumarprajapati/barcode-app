import { loadPlans } from "@/lib/billing/catalog";
import { buildInvoicePdf } from "@/lib/billing/invoice";
import { nextInvoiceNo } from "@/lib/billing/invoice-no";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await readSession();
  if (!session || session.role !== "ADMIN") return new Response("Unauthorized", { status: 401 });
  const { id } = await context.params;
  const payment = await db.payment.findFirst({
    where: { id, status: { in: ["PAID", "REFUNDED"] } },
    include: { company: true },
  });
  if (!payment) return new Response("Receipt not found", { status: 404 });
  const invoiceNo = payment.invoiceNo ?? (await nextInvoiceNo());
  if (!payment.invoiceNo) {
    await db.payment.update({ where: { id: payment.id }, data: { invoiceNo } });
  }

  const plans = await loadPlans();
  const pdf = buildInvoicePdf({
    invoiceNo,
    paidAt: payment.periodStart ?? payment.createdAt,
    plan: payment.plan,
    planName: plans[payment.plan].name,
    amountPaise: payment.amountPaise,
    company: payment.company,
  });
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoiceNo}.pdf"`,
    },
  });
}
