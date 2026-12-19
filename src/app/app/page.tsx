import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Barcode,
  FileSpreadsheet,
  Package,
  Plus,
  Printer,
  QrCode,
  ScanLine,
} from "lucide-react";
import { Alert, Card, PageHeader, StatCard, buttonClass } from "@/components/ui";
import { prefixCapacity } from "@/lib/barcode/gtin";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { daysAgo, lastDays } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard" };

const ACTION_LABELS: Record<string, string> = {
  signup: "Account created",
  login: "Logged in",
  logout: "Logged out",
  "product.create": "Product added",
  "product.update": "Product updated",
  "product.delete": "Product deleted",
  "batch.create": "Batch added",
  "batch.delete": "Batch deleted",
  "barcode.save": "Barcode saved",
  "labels.print": "Labels printed",
  "bulk.import": "Bulk import",
  "prefix.create": "Prefix added",
  "prefix.delete": "Prefix removed",
  "company.update": "Company updated",
  "account.export": "Data exported",
  "billing.upgrade": "Plan upgraded",
  "team.invite": "Team member invited",
  "team.invite.revoke": "Invite revoked",
  "team.member.remove": "Team member removed",
  "invite.accept": "Invite accepted",
  "password.reset.request": "Password reset requested",
  "password.reset": "Password changed",
};

const QUICK_ACTIONS = [
  { href: "/app/products/new", label: "Add product", body: "New GTIN assigned automatically", icon: Plus },
  { href: "/app/generate", label: "Generate barcode", body: "EAN, GS1-128, QR, DataMatrix", icon: Barcode },
  { href: "/app/labels", label: "Print labels", body: "PDF sheets or Zebra ZPL", icon: Printer },
  { href: "/app/bulk", label: "Bulk import", body: "Upload products from CSV", icon: FileSpreadsheet },
  { href: "/app/scanner", label: "Scan & verify", body: "Check stock with your camera", icon: ScanLine },
];

const CHART_DAYS = 14;

export default async function DashboardPage() {
  const { user, companyId } = await requireCompany();
  const since = daysAgo(30);

  const [products, barcodes, scans, printJobs, prefixes, recent, chartEvents] = await Promise.all([
    db.product.count({ where: { companyId } }),
    db.barcode.count({ where: { companyId } }),
    db.scanEvent.count({ where: { companyId, createdAt: { gte: since } } }),
    db.printJob.aggregate({ where: { companyId }, _sum: { labelCount: true } }),
    db.gs1Prefix.findMany({ where: { companyId }, include: { _count: { select: { products: true } } } }),
    db.auditLog.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { user: { select: { name: true } } },
    }),
    db.scanEvent.findMany({
      where: { companyId, createdAt: { gte: daysAgo(CHART_DAYS) } },
      select: { createdAt: true },
    }),
  ]);

  const perDay = new Map(lastDays(CHART_DAYS).map((d) => [d, 0]));
  for (const e of chartEvents) {
    const key = e.createdAt.toISOString().slice(0, 10);
    if (perDay.has(key)) perDay.set(key, perDay.get(key)! + 1);
  }
  const chartMax = Math.max(1, ...perDay.values());
  const chartTotal = [...perDay.values()].reduce((a, b) => a + b, 0);
  const firstName = user.name.split(/\s+/)[0];

  return (
    <>
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Here is what is happening with your products and labels."
        actions={
          <>
            <Link href="/app/labels" className={buttonClass("secondary")}>
              <Printer className="h-4 w-4" aria-hidden />
              Print labels
            </Link>
            <Link href="/app/products/new" className={buttonClass()}>
              <Plus className="h-4 w-4" aria-hidden />
              Add product
            </Link>
          </>
        }
      />

      {prefixes.length === 0 && (
        <div className="mb-6">
          <Alert kind="info">
            Add your GS1 company prefix in{" "}
            <Link href="/app/settings" className="font-semibold underline">
              Settings
            </Link>{" "}
            so new products get GTINs automatically.
          </Alert>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Products" value={products.toLocaleString("en-IN")} icon={<Package className="h-4 w-4" />} tone="indigo" />
        <StatCard label="Barcodes saved" value={barcodes.toLocaleString("en-IN")} icon={<QrCode className="h-4 w-4" />} tone="violet" />
        <StatCard
          label="Labels printed"
          value={(printJobs._sum.labelCount ?? 0).toLocaleString("en-IN")}
          icon={<Printer className="h-4 w-4" />}
          tone="sky"
        />
        <StatCard
          label="Consumer scans"
          value={scans.toLocaleString("en-IN")}
          hint="Last 30 days"
          icon={<ScanLine className="h-4 w-4" />}
          tone="emerald"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold text-slate-900">Consumer scans</h2>
              <p className="text-sm text-slate-500">
                {chartTotal.toLocaleString("en-IN")} scans in the last {CHART_DAYS} days
              </p>
            </div>
            <Link href="/app/scans" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500">
              Analytics <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="mt-6 flex h-44 items-end gap-1.5">
            {[...perDay.entries()].map(([day, n]) => (
              <div key={day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${day}: ${n} scans`}>
                <div
                  className="rounded-t-md bg-gradient-to-t from-indigo-600 to-violet-400 transition group-hover:from-indigo-500"
                  style={{ height: `${(n / chartMax) * 100}%`, minHeight: n ? 6 : 2, opacity: n ? 1 : 0.25 }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-400">
            <span>{[...perDay.keys()][0]?.slice(5)}</span>
            <span>Today</span>
          </div>
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Quick actions</h2>
          <ul className="mt-4 space-y-1">
            {QUICK_ACTIONS.map(({ href, label, body, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="group flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-slate-50">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-900">{label}</span>
                    <span className="block truncate text-xs text-slate-500">{body}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="font-semibold text-slate-900">GTIN capacity</h2>
          <p className="text-sm text-slate-500">How many product numbers each prefix has left.</p>
          {prefixes.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No prefixes yet.</p>
          ) : (
            <ul className="mt-5 space-y-5">
              {prefixes.map((p) => {
                const capacity = prefixCapacity(p.prefix);
                const pct = Math.min(100, (p.nextItemRef / capacity) * 100);
                return (
                  <li key={p.id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-mono font-medium text-slate-800">
                        {p.prefix}
                        <span className="ml-2 font-sans text-xs font-normal text-slate-500">
                          {p.kind}
                          {p.label && ` - ${p.label}`}
                        </span>
                      </span>
                      <span className="text-xs text-slate-500">
                        {p.nextItemRef.toLocaleString("en-IN")} / {capacity.toLocaleString("en-IN")} used
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-500"
                        style={{ width: `${Math.max(pct, 1)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Recent activity</h2>
          {recent.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No activity yet.</p>
          ) : (
            <ol className="relative mt-5 space-y-4 border-l border-slate-200 pl-5">
              {recent.map((log) => (
                <li key={log.id} className="relative">
                  <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-4 ring-indigo-50" />
                  <p className="text-sm text-slate-800">
                    {ACTION_LABELS[log.action] ?? log.action}
                    {log.user && <span className="text-slate-500"> by {log.user.name}</span>}
                  </p>
                  <time className="text-xs text-slate-400">{log.createdAt.toLocaleString("en-IN")}</time>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </>
  );
}
