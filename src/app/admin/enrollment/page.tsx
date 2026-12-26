import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader, StatCard, buttonClass } from "@/components/ui";
import { loadPlanList, loadPlans } from "@/lib/billing/catalog";
import { effectivePlan } from "@/lib/billing/plans";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import type { PlanTier } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Plan enrolment" };

const PLAN_IDS: PlanTier[] = ["STARTER", "BUSINESS", "ENTERPRISE"];

function monthKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function emptyCounts(): Record<PlanTier, number> {
  return { STARTER: 0, BUSINESS: 0, ENTERPRISE: 0 };
}

function hrefFor(month: string, plan: string) {
  const params = new URLSearchParams();
  if (month) params.set("month", month);
  if (plan) params.set("plan", plan);
  const query = params.toString();
  return query ? `/admin/enrollment?${query}` : "/admin/enrollment";
}

export default async function EnrollmentPage({ searchParams }: PageProps<"/admin/enrollment">) {
  await requireAdmin();
  const params = await searchParams;
  const month = typeof params.month === "string" && /^\d{4}-\d{2}$/.test(params.month) ? params.month : "";
  const planFilter = typeof params.plan === "string" && PLAN_IDS.includes(params.plan as PlanTier) ? (params.plan as PlanTier) : "";

  const [plans, planList, companies, payments] = await Promise.all([
    loadPlans(),
    loadPlanList(),
    db.company.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        plan: true,
        planUntil: true,
        createdAt: true,
        users: { where: { role: "OWNER" }, select: { email: true }, take: 1 },
        _count: { select: { products: true } },
      },
    }),
    db.payment.findMany({
      where: { status: "PAID" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        plan: true,
        amountPaise: true,
        createdAt: true,
        company: { select: { id: true, name: true } },
      },
    }),
  ]);

  const rows = companies.map((company) => ({
    ...company,
    currentPlan: effectivePlan(company.plan, company.planUntil),
    month: monthKey(company.createdAt),
  }));

  const months = [...new Set(rows.map((row) => row.month))].sort().reverse();
  const monthRows = months.map((key) => {
    const counts = emptyCounts();
    for (const row of rows) {
      if (row.month === key) counts[row.currentPlan] += 1;
    }
    return { key, counts, total: counts.STARTER + counts.BUSINESS + counts.ENTERPRISE };
  });

  const visible = rows.filter((row) => (!month || row.month === month) && (!planFilter || row.currentPlan === planFilter));
  const visibleCounts = emptyCounts();
  for (const row of visible) visibleCounts[row.currentPlan] += 1;

  const visiblePayments = payments.filter((payment) => !month || monthKey(payment.createdAt) === month);
  const paidCounts = emptyCounts();
  for (const payment of visiblePayments) paidCounts[payment.plan] += 1;

  return (
    <>
      <PageHeader
        title="Plan enrolment"
        description="See how many customers are on each plan, including free and paid plans, and review those numbers by month."
      />

      <Card className="mb-6">
        <form className="flex flex-wrap items-end gap-3" action="/admin/enrollment">
          <label className="text-sm font-medium text-slate-700">
            Join month
            <select name="month" defaultValue={month} className="mt-1.5 block rounded-xl border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-200">
              <option value="">All months</option>
              {months.map((key) => (
                <option key={key} value={key}>
                  {monthLabel(key)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Current plan
            <select name="plan" defaultValue={planFilter} className="mt-1.5 block rounded-xl border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-200">
              <option value="">All plans</option>
              {planList.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </select>
          </label>
          <button className={buttonClass()} type="submit">
            Show
          </button>
          {(month || planFilter) && (
            <Link href="/admin/enrollment" className={buttonClass("secondary")}>
              Clear
            </Link>
          )}
        </form>
        <p className="mt-3 text-sm text-slate-500">
          Customer counts use each company&apos;s current plan. An expired paid plan counts as {plans.STARTER.name}.
        </p>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Customers shown" value={visible.length.toLocaleString("en-IN")} hint={month ? monthLabel(month) : "All months"} />
        {planList.map((plan) => (
          <Link key={plan.id} href={hrefFor(month, plan.id)} className="block">
            <StatCard
              label={plan.name}
              value={visibleCounts[plan.id].toLocaleString("en-IN")}
              hint={plan.priceInr === 0 ? "Free plan" : "Paid plan"}
              tone={plan.id === "STARTER" ? "sky" : plan.id === "BUSINESS" ? "indigo" : "violet"}
            />
          </Link>
        ))}
      </div>

      <Card className="mt-6 overflow-hidden p-0">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="font-semibold text-slate-900">Customers by join month</h2>
          <p className="text-sm text-slate-500">Each row counts companies that joined in that month, grouped by their current plan.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Month</th>
                {planList.map((plan) => (
                  <th key={plan.id} className="px-4 py-3 text-right">
                    {plan.name}
                  </th>
                ))}
                <th className="px-6 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthRows.map((row) => (
                <tr key={row.key} className={row.key === month ? "bg-indigo-50/60" : "hover:bg-slate-50/60"}>
                  <td className="px-6 py-3">
                    <Link href={hrefFor(row.key, planFilter)} className="font-medium text-indigo-600 hover:underline">
                      {monthLabel(row.key)}
                    </Link>
                  </td>
                  {planList.map((plan) => (
                    <td key={plan.id} className="px-4 py-3 text-right tabular-nums">
                      <Link href={hrefFor(row.key, plan.id)} className="hover:underline">
                        {row.counts[plan.id].toLocaleString("en-IN")}
                      </Link>
                    </td>
                  ))}
                  <td className="px-6 py-3 text-right font-medium tabular-nums">{row.total.toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-6 overflow-hidden p-0">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="font-semibold text-slate-900">Paid plan checkouts</h2>
          <p className="text-sm text-slate-500">
            {month ? `Paid upgrades in ${monthLabel(month)}.` : "Paid upgrades across all months."} Business{" "}
            {paidCounts.BUSINESS.toLocaleString("en-IN")}, Enterprise {paidCounts.ENTERPRISE.toLocaleString("en-IN")}.
          </p>
        </div>
        {visiblePayments.length === 0 ? (
          <p className="px-6 py-4 text-sm text-slate-500">No paid checkouts in this view.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visiblePayments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="whitespace-nowrap px-6 py-3 text-slate-500">{payment.createdAt.toLocaleString("en-IN")}</td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/customers/${payment.company.id}`} className="font-medium text-indigo-600 hover:underline">
                        {payment.company.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{plans[payment.plan].name}</td>
                    <td className="px-6 py-3 text-right">Rs. {(payment.amountPaise / 100).toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-6 overflow-hidden p-0">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="font-semibold text-slate-900">Customers</h2>
          <p className="text-sm text-slate-500">
            {visible.length.toLocaleString("en-IN")} companies
            {month ? ` joined in ${monthLabel(month)}` : ""}
            {planFilter ? ` on ${plans[planFilter].name}` : ""}.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Company</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Current plan</th>
                <th className="px-4 py-3 text-right">Products</th>
                <th className="px-6 py-3">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((company) => (
                <tr key={company.id} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3">
                    <Link href={`/admin/customers/${company.id}`} className="font-medium text-indigo-600 hover:underline">
                      {company.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{company.users[0]?.email ?? "-"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={company.currentPlan === "STARTER" ? "slate" : "indigo"}>{plans[company.currentPlan].name}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{company._count.products.toLocaleString("en-IN")}</td>
                  <td className="whitespace-nowrap px-6 py-3 text-slate-500">{company.createdAt.toLocaleDateString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
