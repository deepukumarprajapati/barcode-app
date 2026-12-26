import { z } from "zod";
import { loadPlans } from "@/lib/billing/catalog";
import { completePaidPayment } from "@/lib/billing/complete-payment";
import { applyOfferPrice, normalizeOfferCode, offerPlanError, offerWindowError } from "@/lib/billing/offers";
import { createRazorpayOrder, getRazorpayKeyId } from "@/lib/billing/razorpay";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";

const OrderSchema = z.object({
  plan: z.enum(["BUSINESS", "ENTERPRISE"]),
  offerCode: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  const session = await readSession();
  if (!session?.companyId) return new Response("Unauthorized", { status: 401 });

  const parsed = OrderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Choose Business or Enterprise plan" }, { status: 400 });
  }

  const plans = await loadPlans();
  const plan = plans[parsed.data.plan];
  const company = await db.company.findUniqueOrThrow({ where: { id: session.companyId } });

  let amountPaise = plan.amountPaise;
  let offerId: string | undefined;
  const rawCode = parsed.data.offerCode?.trim();
  if (rawCode) {
    const offer = await db.offer.findUnique({ where: { code: normalizeOfferCode(rawCode) } });
    if (!offer) return Response.json({ error: "That offer code was not found" }, { status: 400 });
    const windowError = offerWindowError(offer);
    if (windowError) return Response.json({ error: windowError }, { status: 400 });
    const planError = offerPlanError(offer, parsed.data.plan);
    if (planError) return Response.json({ error: planError }, { status: 400 });
    amountPaise = applyOfferPrice(plan.amountPaise, offer).amountPaise;
    offerId = offer.id;
  }

  try {
    if (amountPaise === 0) {
      const payment = await db.payment.create({
        data: {
          companyId: company.id,
          plan: plan.id,
          amountPaise: 0,
          listAmountPaise: plan.amountPaise,
          currency: "INR",
          razorpayOrderId: `free_${company.id.slice(-8)}_${Date.now()}`,
          offerId,
        },
      });
      await completePaidPayment(payment.id, `free_${payment.id}`, { userId: session.userId });
      return Response.json({ mode: "free", planName: plan.name, paymentId: payment.id });
    }

    const order = await createRazorpayOrder(amountPaise, `lf_${company.id.slice(-8)}_${Date.now()}`);
    const payment = await db.payment.create({
      data: {
        companyId: company.id,
        plan: plan.id,
        amountPaise: order.amount,
        listAmountPaise: plan.amountPaise,
        currency: order.currency,
        razorpayOrderId: order.id,
        offerId,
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
