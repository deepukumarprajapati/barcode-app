import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader, buttonClass } from "@/components/ui";
import { loadPlans } from "@/lib/billing/catalog";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { refundPayment } from "../actions";

export const metadata: Metadata = { title: "Payments" };

const PAGE_SIZE = 50;

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Number(typeof params.page === "string" ? params.page : "1") || 1);
  const [total, payments, plans] = await Promise.all([
    db.payment.count(),
    db.payment.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { company: { select: { id: true, name: true } }, offer: { select: { code: true } } },
    }),
    loadPlans(),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader title="Payments" description="Checkout records, receipts and refunds across all customers." />
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Offer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td className="whitespace-nowrap px-6 py-3 text-slate-500">{payment.createdAt.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/customers/${payment.company.id}`} className="font-medium text-indigo-600 hover:underline">
                      {payment.company.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{plans[payment.plan].name}</td>
                  <td className="px-4 py-3">Rs. {(payment.amountPaise / 100).toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3 font-mono text-xs">{payment.offer?.code ?? "-"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={payment.status === "PAID" ? "green" : payment.status === "FAILED" || payment.status === "REFUNDED" ? "red" : "amber"}>
                      {payment.status.toLowerCase()}
                    </Badge>
                  </td>
                  <td className="px-6 py-3">
                    <div className="flex flex-wrap gap-2">
                      {(payment.status === "PAID" || payment.status === "REFUNDED") && (
                        <a href={`/api/admin/payments/${payment.id}/invoice`} className="text-indigo-600 hover:underline">
                          Receipt
                        </a>
                      )}
                      {payment.status === "PAID" && (
                        <form action={refundPayment}>
                          <input type="hidden" name="id" value={payment.id} />
                          <button type="submit" className="text-red-600 hover:underline">
                            Refund
                          </button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-slate-500">
            Page {page} of {pages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link href={`/admin/payments?page=${page - 1}`} className={buttonClass("secondary")}>
                Previous
              </Link>
            )}
            {page < pages && (
              <Link href={`/admin/payments?page=${page + 1}`} className={buttonClass("secondary")}>
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
