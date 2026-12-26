import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, buttonClass } from "@/components/ui";
import { loadPlanFor } from "@/lib/billing/catalog";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { labelGaps } from "@/lib/label-ready";
import { LabelDesigner } from "./label-designer";

export const metadata: Metadata = { title: "Print labels" };

export default async function LabelsPage({ searchParams }: PageProps<"/app/labels">) {
  const { companyId, user } = await requireCompany();
  const plan = await loadPlanFor(user.company!);
  const { product, batch } = await searchParams;
  const products = await db.product.findMany({
    where: { companyId, status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      gtin: true,
      mrp: true,
      netQuantity: true,
      unit: true,
      countryOfOrigin: true,
      foodMark: true,
      ingredients: true,
      batches: { orderBy: { createdAt: "desc" }, select: { id: true, batchNo: true, expiry: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Print labels"
        description="Choose one or more products and print labels as PDF or ZPL."
      />
      {products.length === 0 ? (
        <EmptyState
          title="No products to print"
          description="Add a product first."
          action={
            <Link href="/app/products/new" className={buttonClass()}>
              Add product
            </Link>
          }
        />
      ) : (
        <LabelDesigner
          products={products.map((p) => ({
            id: p.id,
            name: p.name,
            gtin: p.gtin,
            gaps: labelGaps({ ...p, fssaiNo: user.company?.fssaiNo ?? null }),
            batches: p.batches.map((b) => ({ id: b.id, batchNo: b.batchNo, expiry: b.expiry?.toISOString().slice(0, 10) ?? null })),
          }))}
          initialProductId={typeof product === "string" ? product : undefined}
          initialBatchId={typeof batch === "string" ? batch : undefined}
          canExportZpl={plan.zplExport}
          canSerialize={plan.serialization}
        />
      )}
    </>
  );
}
