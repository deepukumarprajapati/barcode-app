import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { setAdminReportStatus } from "../actions";

export const metadata: Metadata = { title: "Product reports" };

const REASONS: Record<string, string> = {
  fake: "Looks fake",
  expired: "Sold after expiry",
  damaged: "Damaged or tampered",
  wrong: "Wrong details",
};

export default async function AdminReportsPage() {
  await requireAdmin();
  const reports = await db.productReport.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      company: { select: { id: true, name: true } },
      product: { select: { name: true, gtin: true } },
    },
  });

  return (
    <>
      <PageHeader title="Product reports" description="Problems reported from public product pages." />
      {reports.length === 0 ? (
        <EmptyState title="No reports yet" description="Customer scan reports appear here." />
      ) : (
        <Card>
          <ul className="divide-y divide-slate-100 text-sm">
            {reports.map((report) => (
              <li key={report.id} className="py-3">
                <Link href={`/admin/customers/${report.company.id}`} className="font-medium text-indigo-600 hover:underline">
                  {report.company.name}
                </Link>
                <p className="text-slate-800">
                  {report.product.name} · {report.product.gtin}
                </p>
                <p className="text-slate-700">{REASONS[report.reason] ?? report.reason}</p>
                {report.details && <p className="text-slate-600">{report.details}</p>}
                <p className="text-xs text-slate-400">
                  {report.status === "REVIEWED" ? "Reviewed" : "Open"}
                  {report.contact ? ` · ${report.contact}` : ""}
                  {` · ${report.createdAt.toLocaleString("en-IN")}`}
                </p>
                <form action={setAdminReportStatus} className="mt-2">
                  <input type="hidden" name="id" value={report.id} />
                  <input type="hidden" name="status" value={report.status === "REVIEWED" ? "OPEN" : "REVIEWED"} />
                  <button className="text-sm font-medium text-indigo-600 hover:underline">
                    {report.status === "REVIEWED" ? "Reopen" : "Mark reviewed"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
