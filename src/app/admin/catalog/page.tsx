import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader, buttonClass, inputClass } from "@/components/ui";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { setAdminProductStatus } from "../actions";

export const metadata: Metadata = { title: "Product catalog" };

export default async function CatalogPage({ searchParams }: PageProps<"/admin/catalog">) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const products = await db.product.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { brand: { contains: q, mode: "insensitive" } },
            { gtin: { contains: q, mode: "insensitive" } },
            { company: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { company: { select: { id: true, name: true, countryCode: true } } },
  });

  return (
    <>
      <PageHeader title="Product catalog" description="Products registered by every customer company." />
      <Card className="mb-6">
        <form className="flex flex-wrap gap-3" action="/admin/catalog">
          <input className={`${inputClass} max-w-md`} name="q" defaultValue={q} placeholder="Search product, brand, barcode or company" />
          <button className={buttonClass()} type="submit">
            Search
          </button>
        </form>
      </Card>
      <Card className="overflow-hidden p-0">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-6 py-3">Product</th>
              <th className="px-4 py-3">Barcode</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-6 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((product) => (
              <tr key={product.id}>
                <td className="px-6 py-3">
                  <p className="font-medium text-slate-900">{product.name}</p>
                  <p className="text-xs text-slate-500">{product.brand ?? "-"}</p>
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  <Link href={`/summary/${product.gtin}`} className="text-indigo-600 hover:underline">
                    {product.gtin}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Link href={`/admin/customers/${product.company.id}`} className="text-indigo-600 hover:underline">
                    {product.company.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={product.status === "ACTIVE" ? "green" : "slate"}>{product.status.toLowerCase()}</Badge>
                </td>
                <td className="px-6 py-3">
                  <form action={setAdminProductStatus}>
                    <input type="hidden" name="id" value={product.id} />
                    <input type="hidden" name="status" value={product.status === "ACTIVE" ? "DISCONTINUED" : "ACTIVE"} />
                    <button type="submit" className="text-indigo-600 hover:underline">
                      {product.status === "ACTIVE" ? "Discontinue" : "Reactivate"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
