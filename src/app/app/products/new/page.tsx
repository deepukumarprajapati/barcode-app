import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import Link from "next/link";
import { Alert, buttonClass } from "@/components/ui";
import { planFor, productLimitError } from "@/lib/billing/plans";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  const { companyId, user } = await requireCompany();
  const [prefixes, productCount, clientBrands] = await Promise.all([
    db.gs1Prefix.findMany({
      where: { companyId },
      orderBy: { createdAt: "asc" },
      select: { id: true, prefix: true, kind: true, label: true },
    }),
    db.product.count({ where: { companyId } }),
    db.clientBrand.findMany({ where: { companyId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const limitError = productLimitError(planFor(user.company!), productCount);
  return (
    <>
      <PageHeader title="Add product" description="Each size, flavour or pack needs its own product and GTIN." />
      {limitError ? (
        <Card className="max-w-3xl space-y-4">
          <Alert kind="error">{limitError}</Alert>
          <Link href="/app/billing" className={buttonClass()}>
            View plans
          </Link>
        </Card>
      ) : (
        <Card className="max-w-3xl">
          <ProductForm prefixes={prefixes} clientBrands={clientBrands} />
        </Card>
      )}
    </>
  );
}
