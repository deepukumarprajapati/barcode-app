import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { loadPlanList } from "@/lib/billing/catalog";
import { requireAdmin } from "@/lib/dal";
import { PlanForm } from "./plan-form";

export const metadata: Metadata = { title: "Plans and prices" };

export default async function PricingPage() {
  await requireAdmin();
  const plans = await loadPlanList();
  return (
    <>
      <PageHeader
        title="Plans and prices"
        description="Changes appear on the public pricing page, customer billing, and product limits."
      />
      <div className="grid gap-6 xl:grid-cols-3">
        {plans.map((plan) => (
          <Card key={plan.id}>
            <h2 className="mb-4 font-semibold text-slate-900">{plan.name}</h2>
            <PlanForm plan={plan} />
          </Card>
        ))}
      </div>
    </>
  );
}
