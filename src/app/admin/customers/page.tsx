import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader, buttonClass, inputClass } from "@/components/ui";
import { loadPlans } from "@/lib/billing/catalog";
import { effectivePlan } from "@/lib/billing/plans";
import { countryName } from "@/lib/countries";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const plans = await loadPlans();
  const companies = await db.company.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { gstin: { contains: q, mode: "insensitive" } },
            { countryCode: { equals: q.toUpperCase() } },
            { users: { some: { email: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      _count: { select: { users: true, products: true } },
      users: { where: { role: "OWNER" }, select: { email: true, name: true }, take: 1 },
    },
  });

  return (
    <>
      <PageHeader title="Customer data" description="Companies, owners, plans and product counts." />
      <Card className="mb-6">
        <form className="flex flex-wrap gap-3" action="/admin/customers">
          <input className={`${inputClass} max-w-md`} name="q" defaultValue={q} placeholder="Search company, email, GSTIN or country code" />
          <button className={buttonClass()} type="submit">
            Search
          </button>
        </form>
      </Card>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Company</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3 text-right">Users</th>
                <th className="px-4 py-3 text-right">Products</th>
                <th className="px-6 py-3">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies.map((company) => {
                const plan = effectivePlan(company.plan, company.planUntil);
                return (
                  <tr key={company.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3">
                      <Link href={`/admin/customers/${company.id}`} className="font-medium text-indigo-600 hover:underline">
                        {company.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{company.users[0]?.email ?? "-"}</td>
                    <td className="px-4 py-3">{countryName(company.countryCode)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2">
                        <Badge tone={plan === "STARTER" ? "slate" : "indigo"}>{plans[plan].name}</Badge>
                        {company.suspendedAt && <Badge tone="red">suspended</Badge>}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{company._count.users}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{company._count.products}</td>
                    <td className="whitespace-nowrap px-6 py-3 text-slate-500">{company.createdAt.toLocaleDateString("en-IN")}</td>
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
