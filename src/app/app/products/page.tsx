import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader, buttonClass, inputClass } from "@/components/ui";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Products" };

const PAGE_SIZE = 25;

export default async function ProductsPage({ searchParams }: PageProps<"/app/products">) {
  const { companyId } = await requireCompany();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const where = {
    companyId,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { gtin: { contains: q } },
            { sku: { contains: q, mode: "insensitive" as const } },
            { brand: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [products, total] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { batches: true } } },
    }),
    db.product.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Products"
        description={`${total.toLocaleString("en-IN")} products. One GTIN per product, size or variant.`}
        actions={
          <>
            <Link href="/app/bulk" className={buttonClass("secondary")}>
              Import CSV
            </Link>
            <Link href="/app/products/new" className={buttonClass()}>
              Add product
            </Link>
          </>
        }
      />

      <form className="mb-4">
        <input name="q" defaultValue={q} placeholder="Search by name, GTIN, SKU or brand" className={`${inputClass} max-w-md`} />
      </form>

      {products.length === 0 ? (
        <EmptyState
          title={q ? "No matching products" : "No products yet"}
          description={q ? "Try a different search." : "Add your first product or import a CSV file."}
          action={
            !q && (
              <Link href="/app/products/new" className={buttonClass()}>
                Add product
              </Link>
            )
          }
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">GTIN</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3 text-right">MRP</th>
                <th className="px-4 py-3">Net qty</th>
                <th className="px-4 py-3">Batches</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/app/products/${p.id}`} className="font-medium text-indigo-600 hover:text-indigo-500">
                      {p.name}
                    </Link>
                    {p.brand && <p className="text-xs text-slate-500">{p.brand}</p>}
                  </td>
                  <td className="px-4 py-3 font-mono">{p.gtin}</td>
                  <td className="px-4 py-3 text-slate-600">{p.sku}</td>
                  <td className="px-4 py-3 text-right">{p.mrp ? `Rs. ${p.mrp.toFixed(2)}` : ""}</td>
                  <td className="px-4 py-3 text-slate-600">{p.netQuantity ? `${p.netQuantity} ${p.unit ?? ""}` : ""}</td>
                  <td className="px-4 py-3">{p._count.batches}</td>
                  <td className="px-4 py-3">
                    <Badge tone={p.status === "ACTIVE" ? "green" : "slate"}>{p.status.toLowerCase()}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>
            Page {page} of {pages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link className={buttonClass("secondary")} href={`?${new URLSearchParams({ q, page: String(page - 1) })}`}>
                Previous
              </Link>
            )}
            {page < pages && (
              <Link className={buttonClass("secondary")} href={`?${new URLSearchParams({ q, page: String(page + 1) })}`}>
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
