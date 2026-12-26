import { z } from "zod";
import { audit } from "@/lib/audit";
import { nextInvoiceNo } from "@/lib/billing/invoice-no";
import { verifyRazorpaySignature } from "@/lib/billing/razorpay";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";

const VerifySchema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
});

export async function POST(request: Request) {
  const session = await readSession();
  if (!session?.companyId) return new Response("Unauthorized", { status: 401 });

  const parsed = VerifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid payment verification payload" }, { status: 400 });

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  const payment = await db.payment.findFirst({
    where: { razorpayOrderId: razorpay_order_id, companyId: session.companyId },
  });
  if (!payment) return Response.json({ error: "Order not found" }, { status: 404 });

  if (!verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    return Response.json({ error: "Payment signature verification failed" }, { status: 400 });
  }

  const now = new Date();
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const invoiceNo = payment.invoiceNo ?? (await nextInvoiceNo());
  await db.$transaction([
    db.payment.update({
      where: { id: payment.id },
      data: {
        status: "PAID",
        razorpayPaymentId: razorpay_payment_id,
        periodStart: now,
        periodEnd,
        invoiceNo,
      },
    }),
    db.company.update({
      where: { id: session.companyId },
      data: { plan: payment.plan, planUntil: periodEnd },
    }),
  ]);

  await audit({
    companyId: session.companyId,
    userId: session.userId,
    action: "billing.upgrade",
    entity: "payment",
    entityId: payment.id,
    meta: { plan: payment.plan, amountPaise: payment.amountPaise },
  });

  return Response.json({ ok: true, plan: payment.plan, planUntil: periodEnd.toISOString() });
}
