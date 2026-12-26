import "server-only";
import { audit } from "@/lib/audit";
import { nextInvoiceNo } from "@/lib/billing/invoice-no";
import { db } from "@/lib/db";

export async function completePaidPayment(paymentId: string, razorpayPaymentId: string, actor?: { userId?: string | null }) {
  const payment = await db.payment.findUnique({ where: { id: paymentId }, include: { offer: true } });
  if (!payment) throw new Error("Order not found");
  if (payment.status === "PAID") return payment;

  const now = new Date();
  const extraDays = payment.offer?.extraDays ?? 0;
  const periodEnd = new Date(now.getTime() + (30 + Math.max(0, extraDays)) * 24 * 60 * 60 * 1000);
  const invoiceNo = payment.invoiceNo ?? (await nextInvoiceNo());

  const updated = await db.$transaction(async (tx) => {
    const paid = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "PAID",
        razorpayPaymentId,
        periodStart: now,
        periodEnd,
        invoiceNo,
      },
    });
    await tx.company.update({
      where: { id: payment.companyId },
      data: { plan: payment.plan, planUntil: periodEnd },
    });
    if (payment.offerId) {
      await tx.offer.update({
        where: { id: payment.offerId },
        data: { redemptionCount: { increment: 1 } },
      });
    }
    return paid;
  });

  await audit({
    companyId: payment.companyId,
    userId: actor?.userId ?? null,
    action: "billing.upgrade",
    entity: "payment",
    entityId: payment.id,
    meta: { plan: payment.plan, amountPaise: payment.amountPaise, offerId: payment.offerId },
  });

  return updated;
}
