import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, PageHeader, buttonClass } from "@/components/ui";
import { loadPlans } from "@/lib/billing/catalog";
import { effectivePlan } from "@/lib/billing/plans";
import { countryName } from "@/lib/countries";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { assignCustomerPlan, setCustomerSuspended } from "../../actions";
import { AdminCompanyForm, DeleteCustomerForm, ResetLinkForm } from "../customer-forms";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [company, plans] = await Promise.all([
    db.company.findUnique({
      where: { id },
      include: {
        users: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true, lastLoginAt: true } },
        products: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, name: true, gtin: true, status: true } },
        payments: { orderBy: { createdAt: "desc" }, take: 10 },
        _count: { select: { products: true, users: true, scanEvents: true } },
      },
    }),
    loadPlans(),
  ]);
  if (!company) notFound();
  const plan = effectivePlan(company.plan, company.planUntil);

  return (
    <>
      <PageHeader
        title={company.name}
        description={`${countryName(company.countryCode)} customer record`}
        actions={
          <a href={`/api/admin/customers/${company.id}/export`} className={buttonClass("secondary")}>
            Export customer data
          </a>
        }
      />

      {company.suspendedAt && (
        <Card className="mb-6 ring-1 ring-red-200">
          <p className="font-semibold text-red-700">This account is suspended</p>
          <p className="mt-1 text-sm text-slate-600">{company.suspendedReason ?? "Suspended by product owner"}</p>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <p className="text-sm text-slate-500">Plan</p>
          <p className="mt-1 text-lg font-semibold">{plans[plan].name}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Users</p>
          <p className="mt-1 text-lg font-semibold">{company._count.users}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Products</p>
          <p className="mt-1 text-lg font-semibold">{company._count.products}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Scans</p>
          <p className="mt-1 text-lg font-semibold">{company._count.scanEvents}</p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold text-slate-900">Company details</h2>
          <p className="mt-1 text-sm text-slate-500">Joined {company.createdAt.toLocaleString("en-IN")}</p>
          <AdminCompanyForm company={company} countryLocked={company._count.products > 0} />
        </Card>

        <div className="space-y-6">
          <Card>
            <h2 className="font-semibold text-slate-900">Assign plan</h2>
            <p className="mt-1 text-sm text-slate-500">Use this for support grants. Paid checkout still happens on the customer billing page.</p>
            <form action={assignCustomerPlan} className="mt-4 space-y-3">
              <input type="hidden" name="companyId" value={company.id} />
              <label className="block text-sm font-medium text-slate-700">
                Plan
                <select name="plan" defaultValue={plan} className="mt-1.5 block w-full rounded-xl border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-200">
                  <option value="STARTER">{plans.STARTER.name}</option>
                  <option value="BUSINESS">{plans.BUSINESS.name}</option>
                  <option value="ENTERPRISE">{plans.ENTERPRISE.name}</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Days
                <input name="days" type="number" min={1} max={3650} defaultValue={30} className="mt-1.5 block w-full rounded-xl border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-200" />
              </label>
              <button className={buttonClass()} type="submit">
                Save plan
              </button>
            </form>
          </Card>

          <Card>
            <h2 className="font-semibold text-slate-900">Account access</h2>
            <p className="mt-1 text-sm text-slate-500">Suspended customers cannot log in. Their public product pages stay available.</p>
            {company.suspendedAt ? (
              <form action={setCustomerSuspended} className="mt-4">
                <input type="hidden" name="companyId" value={company.id} />
                <input type="hidden" name="suspend" value="false" />
                <button className={buttonClass()} type="submit">
                  Restore account
                </button>
              </form>
            ) : (
              <form action={setCustomerSuspended} className="mt-4 space-y-3">
                <input type="hidden" name="companyId" value={company.id} />
                <input type="hidden" name="suspend" value="true" />
                <input
                  name="reason"
                  placeholder="Reason for suspension"
                  className="block w-full rounded-xl border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-200"
                />
                <button className={buttonClass("danger")} type="submit">
                  Suspend account
                </button>
              </form>
            )}
          </Card>
        </div>
      </div>

      <Card className="mt-6 overflow-hidden p-0">
        <h2 className="px-6 pt-6 font-semibold text-slate-900">Users</h2>
        <table className="mt-4 min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-6 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Last login</th>
              <th className="px-6 py-3">Password</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {company.users.map((user) => (
              <tr key={user.id}>
                <td className="px-6 py-3">{user.name}</td>
                <td className="px-4 py-3">{user.email}</td>
                <td className="px-4 py-3">{user.role}</td>
                <td className="px-4 py-3 text-slate-500">{user.lastLoginAt?.toLocaleString("en-IN") ?? "Never"}</td>
                <td className="px-6 py-3">
                  <ResetLinkForm userId={user.id} email={user.email} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="mt-6 overflow-hidden p-0">
        <h2 className="px-6 pt-6 font-semibold text-slate-900">Recent products</h2>
        <ul className="mt-2 divide-y divide-slate-100">
          {company.products.map((product) => (
            <li key={product.id} className="flex items-center justify-between px-6 py-3 text-sm">
              <span>
                {product.name}
                <span className="ml-2 font-mono text-xs text-slate-500">{product.gtin}</span>
              </span>
              <Badge tone={product.status === "ACTIVE" ? "green" : "slate"}>{product.status.toLowerCase()}</Badge>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-6">
        <h2 className="font-semibold text-red-700">Delete customer</h2>
        <p className="mt-1 text-sm text-slate-600">This permanently deletes the company, users, products, payments and scan history.</p>
        <DeleteCustomerForm companyId={company.id} />
      </Card>

      <p className="mt-6 text-sm">
        <Link href="/admin/customers" className="font-medium text-indigo-600 hover:underline">
          Back to customers
        </Link>
      </p>
    </>
  );
}
