import { nextInvoiceNo } from "@/lib/billing/invoice-no";
import { verifyWebhookSignature } from "@/lib/billing/razorpay";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";

  if (!verifyWebhookSignature(rawBody, signature)) {
    return new Response("Invalid signature", { status: 400 });
  }

  const event = JSON.parse(rawBody) as {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
  };

  if (event.event === "payment.captured") {
    const entity = event.payload?.payment?.entity;
    if (entity?.order_id && entity?.id) {
      const payment = await db.payment.findUnique({ where: { razorpayOrderId: entity.order_id } });
      if (payment && payment.status !== "PAID") {
        const now = new Date();
        const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        const invoiceNo = payment.invoiceNo ?? (await nextInvoiceNo());
        await db.$transaction([
          db.payment.update({
            where: { id: payment.id },
            data: { status: "PAID", razorpayPaymentId: entity.id, periodStart: now, periodEnd, invoiceNo },
          }),
          db.company.update({
            where: { id: payment.companyId },
            data: { plan: payment.plan, planUntil: periodEnd },
          }),
        ]);
      }
    }
  }

  return Response.json({ received: true });
}
