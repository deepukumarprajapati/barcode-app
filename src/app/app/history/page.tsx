import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { getSymbology } from "@/lib/barcode/symbologies";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const { companyId } = await requireCompany();
  const [barcodes, jobs] = await Promise.all([
    db.barcode.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { product: { select: { id: true, name: true } }, batch: { select: { batchNo: true } } },
    }),
    db.printJob.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { createdBy: { select: { name: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader title="History" description="Saved barcodes, serial numbers and print jobs." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-x-auto p-0 lg:col-span-2">
          <h2 className="px-6 pt-6 font-semibold text-slate-900">Barcodes (latest 100)</h2>
          {barcodes.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No barcodes yet" description="Save a barcode from the generator or print labels." />
            </div>
          ) : (
            <table className="mt-4 min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Serial</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {barcodes.map((b) => (
                  <tr key={b.id}>
                    <td className="whitespace-nowrap px-4 py-2">{getSymbology(b.symbology)?.label ?? b.symbology}</td>
                    <td className="max-w-xs truncate px-4 py-2 font-mono text-xs" title={b.data}>
                      <Link href={`/app/generate?${new URLSearchParams({ s: b.symbology, d: b.data })}`} className="hover:text-indigo-600">
                        {b.data}
                      </Link>
                    </td>
                    <td className="px-4 py-2">
                      {b.product ? (
                        <Link href={`/app/products/${b.product.id}`} className="text-indigo-600 hover:underline">
                          {b.product.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                      {b.batch && <span className="text-xs text-slate-500"> ({b.batch.batchNo})</span>}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs">{b.serial ?? ""}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-slate-500">{b.createdAt.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Print jobs</h2>
          {jobs.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No print jobs yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {jobs.map((j) => (
                <li key={j.id} className="py-3 text-sm">
                  <p className="font-medium text-slate-800">
                    {j.labelCount.toLocaleString("en-IN")} labels, {j.format.toUpperCase()}
                  </p>
                  <p className="text-xs text-slate-500">
                    {j.layout} - {j.createdBy?.name ?? "deleted user"} - {j.createdAt.toLocaleString("en-IN")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
