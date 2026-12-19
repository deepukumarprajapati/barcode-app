import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  const { companyId } = await requireCompany();
  const prefixes = await db.gs1Prefix.findMany({
    where: { companyId },
    orderBy: { createdAt: "asc" },
    select: { id: true, prefix: true, kind: true, label: true },
  });
  return (
    <>
      <PageHeader title="Add product" description="Each size, flavour or pack needs its own product and GTIN." />
      <Card className="max-w-3xl">
        <ProductForm prefixes={prefixes} />
      </Card>
    </>
  );
}
