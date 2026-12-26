import type { Metadata } from "next";
import { Alert, Card, PageHeader } from "@/components/ui";
import { countryName } from "@/lib/countries";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { getLabelForgeUsage } from "@/lib/labelforge-prefix";
import { CompanyForm, DeleteAccountForm } from "./forms";
import { ApiKeyForm, BrandingForm, ClientBrandForm, ClientBrandList } from "./extra-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/app/settings">) {
  const { user, companyId } = await requireCompany();
  const { welcome } = await searchParams;
  const company = await db.company.findUniqueOrThrow({ where: { id: companyId } });
  const [clientBrands, apiKeys, usage] = await Promise.all([
    db.clientBrand.findMany({
      where: { companyId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, city: true, gstin: true },
    }),
    db.apiKey.findMany({ where: { companyId }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, prefix: true } }),
    getLabelForgeUsage(company.countryCode),
  ]);

  return (
    <>
      <PageHeader title="Settings" description="Company details, barcode numbers and your account." />
      {welcome && (
        <div className="mb-6">
          <Alert kind="success">
            Welcome! New products receive a unique LabelForge barcode such as {company.countryCode}00000000001.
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
            <h2 className="font-semibold text-slate-900">Barcode numbers</h2>
            <p className="mt-1 text-sm text-slate-500">
              LabelForge issues a country code plus serial for each new product, such as {company.countryCode}00000000001.
              The letters come from your company country, {countryName(company.countryCode)}. These codes print as Code 128.
            </p>
            <p className="mt-4 text-sm text-slate-600">
              {usage.used.toLocaleString("en-IN")} {company.countryCode} numbers issued. {usage.remaining.toLocaleString("en-IN")} left
              for this country.
            </p>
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
