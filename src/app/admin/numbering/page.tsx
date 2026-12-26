import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { countryName } from "@/lib/countries";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { NextSerialForm } from "./serial-form";

export const metadata: Metadata = { title: "Barcode numbers" };

export default async function NumberingPage() {
  await requireAdmin();
  const sequences = await db.labelForgeCountrySequence.findMany({ orderBy: { countryCode: "asc" } });
  return (
    <>
      <PageHeader
        title="Barcode numbers"
        description="Each country has its own LabelForge serial. The next product receives the country code plus this serial. You can move the next serial forward, never backward."
      />
      <Card className="overflow-hidden p-0">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-6 py-3">Country</th>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3 text-right">Numbers issued</th>
              <th className="px-4 py-3">Next barcode</th>
              <th className="px-6 py-3">Set next serial</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sequences.map((row) => {
              const issued = Math.max(0, row.nextSerial - 1);
              const next = `${row.countryCode}${String(row.nextSerial).padStart(11, "0")}`;
              return (
                <tr key={row.countryCode}>
                  <td className="px-6 py-3 font-medium text-slate-900">{countryName(row.countryCode)}</td>
                  <td className="px-4 py-3 font-mono">{row.countryCode}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{issued.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3 font-mono">{next}</td>
                  <td className="px-6 py-3">
                    <NextSerialForm countryCode={row.countryCode} nextSerial={row.nextSerial} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
