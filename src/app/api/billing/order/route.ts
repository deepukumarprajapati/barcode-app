import { z } from "zod";
import { PLANS } from "@/lib/billing/plans";
import { createRazorpayOrder, getRazorpayKeyId } from "@/lib/billing/razorpay";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";

const OrderSchema = z.object({
  plan: z.enum(["BUSINESS", "ENTERPRISE"]),
});

export async function POST(request: Request) {
  const session = await readSession();
  if (!session?.companyId) return new Response("Unauthorized", { status: 401 });

  const parsed = OrderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Choose Business or Enterprise plan" }, { status: 400 });
  }

  const plan = PLANS[parsed.data.plan];
  const company = await db.company.findUniqueOrThrow({ where: { id: session.companyId } });

  try {
    const order = await createRazorpayOrder(plan.amountPaise, `lf_${company.id.slice(-8)}_${Date.now()}`);
    const payment = await db.payment.create({
      data: {
        companyId: company.id,
        plan: plan.id,
        amountPaise: order.amount,
        currency: order.currency,
        razorpayOrderId: order.id,
      },
    });

    return Response.json({
      paymentId: payment.id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      mode: order.mode,
      keyId: getRazorpayKeyId(),
      planName: plan.name,
      companyName: company.name,
      companyEmail: company.email ?? "",
      companyPhone: company.phone ?? "",
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
