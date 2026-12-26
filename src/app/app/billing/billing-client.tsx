"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PlanTier } from "@/generated/prisma/browser";
import { Alert, Button, Card, Input } from "@/components/ui";
import type { PlanInfo } from "@/lib/billing/plans";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window !== "undefined" && window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function BillingClient({
  activeTier,
  razorpayLive,
  plans,
  publicOffers,
}: {
  activeTier: PlanTier;
  razorpayLive: boolean;
  plans: PlanInfo[];
  publicOffers: { id: string; code: string; label: string }[];
}) {
  const router = useRouter();
  const [busyPlan, setBusyPlan] = useState<PlanTier | null>(null);
  const [offerCode, setOfferCode] = useState("");
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function upgrade(plan: "BUSINESS" | "ENTERPRISE") {
    setBusyPlan(plan);
    setMessage(null);
    try {
      const res = await fetch("/api/billing/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, offerCode: offerCode.trim() || undefined }),
      });
      const order = await res.json();
      if (!res.ok) {
        setMessage({ kind: "error", text: order.error ?? "Could not start checkout" });
        return;
      }

      if (order.mode === "free") {
        setMessage({ kind: "success", text: `Offer applied. ${order.planName} is now active.` });
        router.refresh();
        return;
      }

      if (order.mode === "demo") {
        const verifyRes = await fetch("/api/billing/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_order_id: order.orderId,
            razorpay_payment_id: `pay_demo_${Date.now()}`,
            razorpay_signature: "demo_ok",
          }),
        });
        const verified = await verifyRes.json();
        if (!verifyRes.ok) {
          setMessage({ kind: "error", text: verified.error ?? "Verification failed" });
          return;
        }
        setMessage({ kind: "success", text: `Upgraded to ${order.planName} (test mode) for 30 days.` });
        router.refresh();
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setMessage({ kind: "error", text: "Could not load Razorpay Checkout. Check your internet connection." });
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "LabelForge",
        description: `${order.planName} plan (30 days)`,
        order_id: order.orderId,
        prefill: {
          name: order.companyName,
          email: order.companyEmail,
          contact: order.companyPhone,
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/billing/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          if (verifyRes.ok) {
            setMessage({ kind: "success", text: `Payment successful! Upgraded to ${order.planName}.` });
            router.refresh();
          } else {
            const err = await verifyRes.json().catch(() => ({}));
            setMessage({ kind: "error", text: err.error ?? "Payment verification failed" });
          }
        },
      });
      rzp.open();
    } finally {
      setBusyPlan(null);
    }
  }

  return (
    <div className="space-y-4">
      {!razorpayLive && (
        <Alert kind="info">
          Running in local test mode (no Razorpay keys set). Clicking Upgrade will simulate a verified INR payment. Set{" "}
          <code className="font-mono">RAZORPAY_KEY_ID</code> and <code className="font-mono">RAZORPAY_KEY_SECRET</code>{" "}
          in <code className="font-mono">.env</code> to accept real UPI/card payments.
        </Alert>
      )}
      {message && <Alert kind={message.kind}>{message.text}</Alert>}

      {publicOffers.length > 0 && (
        <Alert kind="info">
          {publicOffers.map((offer) => `${offer.label} Code: ${offer.code}`).join(" ")}
        </Alert>
      )}

      <div className="max-w-sm">
        <label htmlFor="offerCode" className="block text-sm font-medium text-slate-700">
          Offer code
        </label>
        <Input
          id="offerCode"
          value={offerCode}
          onChange={(event) => setOfferCode(event.target.value)}
          placeholder="Enter an offer code"
          className="mt-1.5"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = plan.id === activeTier;
          return (
            <Card key={plan.id} className={`flex flex-col ${isCurrent ? "ring-2 ring-indigo-600" : ""}`}>
              <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
              <p className="mt-1 text-sm text-slate-500">{plan.tagline}</p>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {plan.priceInr === 0 ? "Free" : `Rs. ${plan.priceInr.toLocaleString("en-IN")}`}
                {plan.priceInr > 0 && <span className="text-sm font-normal text-slate-500"> / 30 days</span>}
              </p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-slate-600">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="text-indigo-600">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                {isCurrent ? (
                  <Button variant="secondary" disabled className="w-full">
                    Current plan
                  </Button>
                ) : plan.id === "STARTER" ? (
                  <Button variant="ghost" disabled className="w-full">
                    Included
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    disabled={busyPlan !== null}
                    onClick={() => upgrade(plan.id as "BUSINESS" | "ENTERPRISE")}
                  >
                    {busyPlan === plan.id
                      ? "Processing..."
                      : razorpayLive
                        ? `Pay Rs. ${plan.priceInr.toLocaleString("en-IN")} with Razorpay`
                        : `Upgrade to ${plan.name} (test)`}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
