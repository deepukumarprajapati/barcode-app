import type { Metadata } from "next";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";
import { prefixCapacity } from "@/lib/barcode/gtin";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { deletePrefix } from "./actions";
import { CompanyForm, DeleteAccountForm, PrefixForm } from "./forms";
import { ApiKeyForm, BrandingForm, ClientBrandForm, ClientBrandList } from "./extra-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/app/settings">) {
  const { user, companyId } = await requireCompany();
  const { welcome } = await searchParams;
  const [company, prefixes, clientBrands, apiKeys] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId } }),
    db.gs1Prefix.findMany({
      where: { companyId },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { products: true } } },
    }),
    db.clientBrand.findMany({
      where: { companyId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, city: true, gstin: true },
    }),
    db.apiKey.findMany({ where: { companyId }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, prefix: true } }),
  ]);

  return (
    <>
      <PageHeader title="Settings" description="Company details, GS1 prefixes and your account." />
      {welcome && (
        <div className="mb-6">
          <Alert kind="success">
            Welcome! Complete your company details and add your GS1 prefix to start creating products.
          </Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold text-slate-900">Company details</h2>
          <p className="mt-1 text-sm text-slate-500">Printed on labels as the manufacturer or marketer address.</p>
          <CompanyForm company={company} />
        </Card>

        <div className="space-y-6">
          <Card>
            <h2 className="font-semibold text-slate-900">GS1 prefixes</h2>
            <p className="mt-1 text-sm text-slate-500">
              Use the company prefix licensed from GS1 India (starts with 890) for retail products, or a restricted
              circulation prefix (20-29) for in-store items only.
            </p>
            {prefixes.length > 0 && (
              <ul className="mt-4 divide-y divide-slate-100">
                {prefixes.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-mono text-sm">
                        {p.prefix} <Badge tone={p.kind === "GS1" ? "indigo" : "amber"}>{p.kind}</Badge>
                      </p>
                      <p className="text-xs text-slate-500">
                        {p.label ? `${p.label} - ` : ""}
                        {p._count.products} products, {(prefixCapacity(p.prefix) - p.nextItemRef).toLocaleString("en-IN")}{" "}
                        GTINs left
                      </p>
                    </div>
                    {p._count.products === 0 && (
                      <form action={deletePrefix}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className="text-sm text-red-600 hover:text-red-500">Remove</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <PrefixForm />
          </Card>

          <Card>
            <h2 className="font-semibold text-slate-900">Public scan page</h2>
            <p className="mt-1 text-sm text-slate-500">Logo, colour and a short note customers see after a scan.</p>
            <BrandingForm logoUrl={company.logoUrl} brandColor={company.brandColor} publicNote={company.publicNote} />
          </Card>

          <Card>
            <h2 className="font-semibold text-slate-900">Client brands</h2>
            <p className="mt-1 text-sm text-slate-500">For printing shops. Assign a client on the product, and labels print that brand.</p>
            <ClientBrandList brands={clientBrands} />
            <ClientBrandForm />
          </Card>

          <Card>
            <h2 className="font-semibold text-slate-900">API keys</h2>
            <p className="mt-1 text-sm text-slate-500">Let billing software read your product list.</p>
            {user.role === "OWNER" ? (
              <ApiKeyForm keys={apiKeys} />
            ) : (
              <p className="mt-4 text-sm text-slate-500">Only the account owner can manage API keys.</p>
            )}
          </Card>

          <Card>
            <h2 className="font-semibold text-slate-900">Your data</h2>
            <p className="mt-1 text-sm text-slate-500">
              Download everything we store about your company, or permanently delete your account (Digital Personal
              Data Protection Act, 2023).
            </p>
            <a
              href="/api/account/export"
              className="mt-4 inline-flex rounded-lg bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm ring-1 ring-slate-300 hover:bg-slate-50"
            >
              Export my data (JSON)
            </a>
            <DeleteAccountForm isOwner={user.role === "OWNER"} />
          </Card>
        </div>
      </div>
    </>
  );
}
