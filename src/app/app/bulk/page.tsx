import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Card, PageHeader, buttonClass } from "@/components/ui";
import { planFor } from "@/lib/billing/plans";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Bulk import" };

const COLUMNS = [
  ["name", "Required. Product name"],
  ["brand", "Optional"],
  ["sku", "Optional. Your item code"],
  ["gtin", "Optional. Leave empty to assign from a prefix"],
  ["mrp", "Optional. Number, e.g. 45.00"],
  ["net_quantity", "Optional, e.g. 100"],
  ["unit", "Optional, e.g. g, kg, ml, pcs"],
  ["hsn_code", "Optional. 4 to 8 digits"],
  ["category", "Optional"],
  ["description", "Optional"],
  ["country_of_origin", "Optional"],
  ["food_mark", "Optional. VEG, NON_VEG or EGG"],
  ["ingredients", "Optional"],
  ["allergens", "Optional"],
  ["nutrition", "Optional"],
  ["storage", "Optional"],
  ["units_per_case", "Optional. Whole number"],
];

export default async function BulkPage() {
  const { companyId, user } = await requireCompany();
  const plan = planFor(user.company!);
  const prefixes = await db.gs1Prefix.findMany({
    where: { companyId },
    select: { id: true, prefix: true, kind: true, label: true },
  });

  return (
    <>
      <PageHeader title="Bulk import" description="Upload products from Excel, Tally or any billing software (save as CSV)." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          {plan.bulkImport ? (
            <ImportForm prefixes={prefixes} />
          ) : (
            <>
              <Alert kind="error">Bulk CSV import is included in the Business plan.</Alert>
              <Link href="/app/billing" className={buttonClass()}>
                View plans
              </Link>
            </>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold text-slate-900">CSV columns</h2>
          <p className="mt-1 text-sm text-slate-500">
            The first row must contain column names. The whole file is checked first; nothing is saved if any row has
            an error.
          </p>
          <table className="mt-4 w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              {COLUMNS.map(([col, desc]) => (
                <tr key={col}>
                  <td className="py-2 pr-4 font-mono text-slate-900">{col}</td>
                  <td className="py-2 text-slate-600">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <a href="/sample-products.csv" download className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:underline">
            Download sample CSV
          </a>
        </Card>
      </div>
    </>
  );
}
