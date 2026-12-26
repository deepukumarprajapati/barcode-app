import { completePaidPayment } from "@/lib/billing/complete-payment";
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
        await completePaidPayment(payment.id, entity.id);
      }
    }
  }

  return Response.json({ received: true });
}
