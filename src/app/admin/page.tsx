import type { Metadata } from "next";
import Link from "next/link";
import { Building2, IndianRupee, Package, Printer, ScanLine, Users } from "lucide-react";
import { Badge, Card, PageHeader, StatCard } from "@/components/ui";
import { loadPlanList, loadPlans } from "@/lib/billing/catalog";
import { effectivePlan } from "@/lib/billing/plans";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { daysAgo, lastDays } from "@/lib/time";

export const metadata: Metadata = { title: "Admin" };

const SIGNUP_DAYS = 30;

function formatInr(paise: number) {
  return `Rs. ${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export default async function AdminPage() {
  await requireAdmin();
  const [plans, planList] = await Promise.all([loadPlans(), loadPlanList()]);
  const since = daysAgo(30);
  const [companies, users, products, labels, scans, revenue, revenue30, recentSignups, list] = await Promise.all([
    db.company.count(),
    db.user.count({ where: { role: { not: "ADMIN" } } }),
    db.product.count(),
    db.printJob.aggregate({ _sum: { labelCount: true } }),
    db.scanEvent.count({ where: { createdAt: { gte: since } } }),
    db.payment.aggregate({ where: { status: "PAID" }, _sum: { amountPaise: true } }),
    db.payment.aggregate({ where: { status: "PAID", createdAt: { gte: since } }, _sum: { amountPaise: true } }),
    db.company.findMany({ where: { createdAt: { gte: daysAgo(SIGNUP_DAYS) } }, select: { createdAt: true } }),
    db.company.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        _count: { select: { users: true, products: true, printJobs: true, scanEvents: true } },
        users: { where: { role: "OWNER" }, select: { email: true, lastLoginAt: true }, take: 1 },
      },
    }),
  ]);

  const planCounts = new Map(planList.map((p) => [p.id, 0]));
  for (const c of list) {
    const plan = effectivePlan(c.plan, c.planUntil);
    planCounts.set(plan, (planCounts.get(plan) ?? 0) + 1);
  }
  const paidCompanies = list.length - (planCounts.get("STARTER") ?? 0);

  const perDay = new Map(lastDays(SIGNUP_DAYS).map((d) => [d, 0]));
  for (const c of recentSignups) {
    const key = c.createdAt.toISOString().slice(0, 10);
    if (perDay.has(key)) perDay.set(key, perDay.get(key)! + 1);
  }
  const signupMax = Math.max(1, ...perDay.values());

  return (
    <>
      <PageHeader title="Platform overview" description="Companies, usage and revenue across LabelForge." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Companies" value={companies.toLocaleString("en-IN")} icon={<Building2 className="h-4 w-4" />} tone="indigo" />
        <StatCard label="Users" value={users.toLocaleString("en-IN")} icon={<Users className="h-4 w-4" />} tone="violet" />
        <StatCard label="Products" value={products.toLocaleString("en-IN")} icon={<Package className="h-4 w-4" />} tone="sky" />
        <StatCard
          label="Labels printed"
          value={(labels._sum.labelCount ?? 0).toLocaleString("en-IN")}
          icon={<Printer className="h-4 w-4" />}
          tone="amber"
        />
        <StatCard
          label="Scans"
          value={scans.toLocaleString("en-IN")}
          hint="Last 30 days"
          icon={<ScanLine className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Revenue"
          value={formatInr(revenue._sum.amountPaise ?? 0)}
          hint={`${formatInr(revenue30._sum.amountPaise ?? 0)} in last 30 days`}
          icon={<IndianRupee className="h-4 w-4" />}
          tone="rose"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <h2 className="font-semibold text-slate-900">New companies</h2>
          <p className="text-sm text-slate-500">
            {recentSignups.length.toLocaleString("en-IN")} signups in the last {SIGNUP_DAYS} days
          </p>
          <div className="mt-6 flex h-40 items-end gap-1">
            {[...perDay.entries()].map(([day, n]) => (
              <div key={day} className="flex h-full flex-1 flex-col justify-end" title={`${day}: ${n} signups`}>
                <div
                  className="rounded-t bg-gradient-to-t from-indigo-600 to-violet-400"
                  style={{ height: `${(n / signupMax) * 100}%`, minHeight: n ? 6 : 2, opacity: n ? 1 : 0.25 }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-400">
            <span>{SIGNUP_DAYS} days ago</span>
            <span>Today</span>
          </div>
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Plans</h2>
          <p className="text-sm text-slate-500">{paidCompanies.toLocaleString("en-IN")} companies on a paid plan</p>
          <ul className="mt-5 space-y-4">
            {planList.map((p) => {
              const n = planCounts.get(p.id) ?? 0;
              const pct = list.length ? (n / list.length) * 100 : 0;
              return (
                <li key={p.id}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-800">{p.name}</span>
                    <span className="text-slate-500">
                      {n} ({Math.round(pct)}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={p.id === "STARTER" ? "h-2 rounded-full bg-slate-400" : "h-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-500"}
                      style={{ width: `${Math.max(pct, n ? 2 : 0)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">Companies</h2>
            <p className="text-sm text-slate-500">Latest 100 sign-ups</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Company</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">GSTIN</th>
                <th className="px-4 py-3 text-right">Users</th>
                <th className="px-4 py-3 text-right">Products</th>
                <th className="px-4 py-3 text-right">Print jobs</th>
                <th className="px-4 py-3 text-right">Scans</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-6 py-3">Last login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((c) => {
                const plan = effectivePlan(c.plan, c.planUntil);
                return (
                  <tr key={c.id} className="transition hover:bg-slate-50/60">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-semibold text-indigo-700">
                          {c.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <Link href={`/admin/customers/${c.id}`} className="truncate font-medium text-indigo-600 hover:underline">
                            {c.name}
                          </Link>
                          <p className="truncate text-xs text-slate-500">{c.users[0]?.email ?? "-"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={plan === "STARTER" ? "slate" : "indigo"}>{plans[plan].name}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{c.gstin ?? "-"}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c._count.users}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c._count.products}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c._count.printJobs}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c._count.scanEvents}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{c.createdAt.toLocaleDateString("en-IN")}</td>
                    <td className="whitespace-nowrap px-6 py-3 text-slate-500">
                      {c.users[0]?.lastLoginAt?.toLocaleString("en-IN") ?? "Never"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
