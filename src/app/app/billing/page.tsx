import type { Metadata } from "next";
import { Badge, Card, PageHeader } from "@/components/ui";
import { loadPlanFor, loadPlanList, loadPublicOffers } from "@/lib/billing/catalog";
import { effectivePlan } from "@/lib/billing/plans";
import { isRazorpayConfigured } from "@/lib/billing/razorpay";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { BillingClient } from "./billing-client";

export const metadata: Metadata = { title: "Billing & Plans" };

export default async function BillingPage() {
  const { companyId } = await requireCompany();
  const [company, productCount, payments, plans, publicOffers] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId } }),
    db.product.count({ where: { companyId } }),
    db.payment.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { offer: { select: { code: true } } },
    }),
    loadPlanList(),
    loadPublicOffers(),
  ]);

  const activeTier = effectivePlan(company.plan, company.planUntil);
  const currentPlan = await loadPlanFor(company);
  const planNames = Object.fromEntries(plans.map((plan) => [plan.id, plan.name]));

  return (
    <>
      <PageHeader
        title="Billing & plans"
        description="Simple INR pricing with UPI, cards, and netbanking via Razorpay."
      />

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Current plan</p>
          <div className="mt-1 flex items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-900">{currentPlan.name}</h2>
            <Badge tone={activeTier === "STARTER" ? "slate" : "indigo"}>
              {currentPlan.priceInr === 0 ? "Free" : `Rs. ${currentPlan.priceInr.toLocaleString("en-IN")} / mo`}
            </Badge>
          </div>
          {company.planUntil && activeTier !== "STARTER" && (
            <p className="mt-1 text-xs text-slate-500">
              Active until {company.planUntil.toLocaleDateString("en-IN")}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-sm text-slate-500">Products used</p>
          <p className="text-lg font-semibold text-slate-900">
            {productCount.toLocaleString("en-IN")}
            {currentPlan.maxProducts ? ` / ${currentPlan.maxProducts}` : " (unlimited)"}
          </p>
        </div>
      </Card>

      <BillingClient
        activeTier={activeTier}
        razorpayLive={isRazorpayConfigured()}
        plans={plans}
        publicOffers={publicOffers.map((offer) => ({ id: offer.id, code: offer.code, label: offer.publicLabel ?? offer.name }))}
      />

      <Card className="mt-6 overflow-x-auto p-0">
        <h2 className="px-6 pt-6 font-semibold text-slate-900">Payment history</h2>
        {payments.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No payments yet.</p>
        ) : (
          <table className="mt-4 min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Offer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap px-4 py-2 text-slate-600">
                    {p.createdAt.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-2 font-medium">{planNames[p.plan] ?? p.plan}</td>
                  <td className="px-4 py-2">Rs. {(p.amountPaise / 100).toLocaleString("en-IN")}</td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-500">{p.offer?.code ?? "-"}</td>
                  <td className="px-4 py-2">
                    <Badge tone={p.status === "PAID" ? "green" : p.status === "FAILED" || p.status === "REFUNDED" ? "red" : "amber"}>
                      {p.status.toLowerCase()}
                    </Badge>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-500">{p.razorpayOrderId}</td>
                  <td className="px-4 py-2">
                    {p.status === "PAID" || p.status === "REFUNDED" ? (
                      <a href={`/api/billing/invoice/${p.id}`} className="text-indigo-600 hover:underline">
                        {p.invoiceNo ?? "Download receipt"}
                      </a>
                    ) : (
                      ""
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
