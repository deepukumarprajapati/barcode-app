import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { setReportStatus } from "./actions";

export const metadata: Metadata = { title: "Product reports" };

const REASONS: Record<string, string> = {
  fake: "Looks fake",
  expired: "Sold after expiry",
  damaged: "Damaged or tampered",
  wrong: "Wrong details",
};

export default async function ReportsPage() {
  const { companyId } = await requireCompany();
  const reports = await db.productReport.findMany({
    where: { companyId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { product: { select: { id: true, name: true } } },
  });

  return (
    <>
      <PageHeader title="Product reports" description="Problems customers reported from the public scan page." />
      {reports.length === 0 ? (
        <EmptyState title="No reports yet" description="When a customer reports a pack, it appears here." />
      ) : (
        <Card>
          <ul className="divide-y divide-slate-100 text-sm">
            {reports.map((r) => (
              <li key={r.id} className="py-3">
                <Link href={`/app/products/${r.product.id}`} className="font-medium text-indigo-600 hover:underline">
                  {r.product.name}
                </Link>
                <p className="text-slate-700">{REASONS[r.reason] ?? r.reason}</p>
                {r.details && <p className="text-slate-600">{r.details}</p>}
                <p className="text-xs text-slate-400">
                  {r.status === "REVIEWED" ? "Reviewed" : "Open"}
                  {r.contact ? ` · ${r.contact}` : ""}
                  {` · ${r.createdAt.toLocaleString("en-IN")}`}
                </p>
                <form action={setReportStatus} className="mt-2">
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="status" value={r.status === "REVIEWED" ? "OPEN" : "REVIEWED"} />
                  <button className="text-sm font-medium text-indigo-600 hover:underline">
                    {r.status === "REVIEWED" ? "Reopen" : "Mark reviewed"}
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
