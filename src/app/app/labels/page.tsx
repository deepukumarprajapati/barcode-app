import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, buttonClass } from "@/components/ui";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { LabelDesigner } from "./label-designer";

export const metadata: Metadata = { title: "Print labels" };

export default async function LabelsPage({ searchParams }: PageProps<"/app/labels">) {
  const { companyId } = await requireCompany();
  const { product } = await searchParams;
  const products = await db.product.findMany({
    where: { companyId, status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      gtin: true,
      batches: { orderBy: { createdAt: "desc" }, select: { id: true, batchNo: true, expiry: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Print labels"
        description="Compliant product labels for A4 sheets or thermal printers, as PDF or ZPL."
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
            ...p,
            batches: p.batches.map((b) => ({ id: b.id, batchNo: b.batchNo, expiry: b.expiry?.toISOString().slice(0, 10) ?? null })),
          }))}
          initialProductId={typeof product === "string" ? product : undefined}
        />
      )}
    </>
  );
}
