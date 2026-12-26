import type { Metadata } from "next";
import { Card, EmptyState, PageHeader, buttonClass } from "@/components/ui";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { daysAgo, lastDays } from "@/lib/time";

export const metadata: Metadata = { title: "Scan analytics" };

const DAYS = 30;

export default async function ScansPage() {
  const { companyId } = await requireCompany();
  const since = daysAgo(DAYS);

  const [events, byProduct, recent] = await Promise.all([
    db.scanEvent.findMany({ where: { companyId, createdAt: { gte: since } }, select: { createdAt: true, serial: true, city: true } }),
    db.scanEvent.groupBy({
      by: ["productId"],
      where: { companyId, createdAt: { gte: since } },
      _count: { _all: true },
      orderBy: { _count: { productId: "desc" } },
      take: 10,
    }),
    db.scanEvent.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { product: { select: { name: true } }, batch: { select: { batchNo: true } } },
    }),
  ]);

  const names = new Map(
    (await db.product.findMany({ where: { id: { in: byProduct.map((b) => b.productId) } }, select: { id: true, name: true } })).map(
      (p) => [p.id, p.name],
    ),
  );

  const perDay = new Map(lastDays(DAYS).map((d) => [d, 0]));
  for (const e of events) {
    const key = e.createdAt.toISOString().slice(0, 10);
    if (perDay.has(key)) perDay.set(key, perDay.get(key)! + 1);
  }
  const max = Math.max(1, ...perDay.values());
  const serialCounts = new Map<string, number>();
  for (const e of events) if (e.serial) serialCounts.set(e.serial, (serialCounts.get(e.serial) ?? 0) + 1);
  const suspicious = [...serialCounts.entries()].filter(([, n]) => n >= 5).sort((a, b) => b[1] - a[1]);
  const cities = new Map<string, number>();
  for (const e of events) {
    const city = e.city?.trim() || "Unknown";
    cities.set(city, (cities.get(city) ?? 0) + 1);
  }
  const topCities = [...cities.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  return (
    <>
      <PageHeader
        title="Scan analytics"
        description="Consumer scans of your Digital Link QR codes. Print serialised QR labels to track individual units."
        actions={
          <a href="/api/scans/export" className={buttonClass("secondary")}>
            Export CSV
          </a>
        }
      />
      {events.length === 0 && recent.length === 0 ? (
        <EmptyState
          title="No scans yet"
          description="Print labels with the Digital Link QR barcode. Each customer scan appears here."
        />
      ) : (
        <div className="space-y-6">
          <Card>
            <h2 className="font-semibold text-slate-900">
              Scans in the last {DAYS} days: {events.length.toLocaleString("en-IN")}
            </h2>
            <div className="mt-4 flex h-40 items-end gap-1">
              {[...perDay.entries()].map(([day, n]) => (
                <div key={day} className="flex-1" title={`${day}: ${n} scans`}>
                  <div className="rounded-t bg-indigo-500" style={{ height: `${(n / max) * 100}%`, minHeight: n ? 4 : 1 }} />
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-4">
            <Card>
              <h2 className="font-semibold text-slate-900">Top products</h2>
              <ul className="mt-4 space-y-2 text-sm">
                {byProduct.map((b) => (
                  <li key={b.productId} className="flex justify-between">
                    <span className="truncate text-slate-700">{names.get(b.productId)}</span>
                    <span className="font-medium">{b._count._all}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <h2 className="font-semibold text-slate-900">Possible counterfeits</h2>
              <p className="mt-1 text-xs text-slate-500">Serial numbers scanned 5 or more times may have been copied.</p>
              {suspicious.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">Nothing suspicious.</p>
              ) : (
                <ul className="mt-4 space-y-2 text-sm">
                  {suspicious.map(([serial, n]) => (
                    <li key={serial} className="flex justify-between">
                      <span className="font-mono">{serial}</span>
                      <span className="font-medium text-red-600">{n} scans</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <h2 className="font-semibold text-slate-900">Scan cities</h2>
              <p className="mt-1 text-xs text-slate-500">Approximate city from the customer network. Local scans stay unknown.</p>
              <ul className="mt-4 space-y-2 text-sm">
                {topCities.map(([city, n]) => (
                  <li key={city} className="flex justify-between">
                    <span>{city}</span>
                    <span className="font-medium">{n}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <h2 className="font-semibold text-slate-900">Latest scans</h2>
              <ul className="mt-4 divide-y divide-slate-100 text-sm">
                {recent.map((r) => (
                  <li key={r.id} className="py-2">
                    <p className="text-slate-800">{r.product.name}</p>
                    <p className="text-xs text-slate-500">
                      {r.batch && `Batch ${r.batch.batchNo} - `}
                      {r.serial && `S/N ${r.serial} - `}
                      {r.city ? `${r.city} - ` : ""}
                      {r.createdAt.toLocaleString("en-IN")}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
