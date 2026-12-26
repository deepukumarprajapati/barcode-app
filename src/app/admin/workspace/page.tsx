import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/dal";

export const metadata: Metadata = { title: "Product owner" };

const OPTIONS = [
  {
    href: "/admin/customers",
    title: "Customer data management",
    body: "Search companies and users, open a customer record, assign a plan, and export that customer's data.",
  },
  {
    href: "/admin/enrollment",
    title: "Plan and month enrolment",
    body: "See how many customers are on the free plan and each paid plan, and review those counts by join month.",
  },
  {
    href: "/admin/pricing",
    title: "Price and plan management",
    body: "Edit plan names, rupee prices, product limits, and which features each plan includes.",
  },
  {
    href: "/admin/offers",
    title: "Offer management",
    body: "Create checkout codes, discounts, extra days, date windows, and public offer labels.",
  },
  {
    href: "/admin/catalog",
    title: "Product catalog",
    body: "Find products across every company by name, brand, or barcode.",
  },
  {
    href: "/admin/numbering",
    title: "Barcode number management",
    body: "See the next LabelForge serial for each country, including India and Nepal.",
  },
  {
    href: "/admin/payments",
    title: "Payments and revenue",
    body: "Review paid, pending, and failed checkouts, including offers used at payment.",
  },
  {
    href: "/admin/reports",
    title: "Consumer report management",
    body: "Review problems customers reported from the public scan page.",
  },
  {
    href: "/admin/audit",
    title: "Audit and activity",
    body: "See logins, product changes, billing events, and product-owner actions.",
  },
];

export default async function WorkspacePage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        title="Product owner options"
        description="Manage customers, prices, offers, catalog data, barcode numbers, payments, and reports."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {OPTIONS.map((option) => (
          <Link key={option.href} href={option.href} className="block">
            <Card className="h-full transition hover:ring-1 hover:ring-indigo-200">
              <h2 className="font-semibold text-slate-900">{option.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{option.body}</p>
              <p className="mt-4 text-sm font-medium text-indigo-600">Open</p>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
