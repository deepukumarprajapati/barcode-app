import type { Metadata } from "next";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Audit log" };

function actionTone(action: string): "slate" | "green" | "amber" | "indigo" | "red" {
  if (action.includes("delete") || action.includes("remove") || action.includes("revoke")) return "red";
  if (action.startsWith("billing") || action.startsWith("password")) return "amber";
  if (action.includes("create") || action === "signup" || action.includes("accept") || action.includes("import")) return "green";
  if (action === "login" || action === "logout") return "slate";
  return "indigo";
}

export default async function AuditPage() {
  await requireAdmin();
  const logs = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { user: { select: { email: true } }, company: { select: { name: true } } },
  });

  return (
    <>
      <PageHeader title="Audit log" description="Latest 200 events across all companies. Every change is recorded." />
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Time</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">User</th>
                <th className="px-6 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id} className="transition hover:bg-slate-50/60">
                  <td className="whitespace-nowrap px-6 py-3 text-slate-500">{l.createdAt.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3">
                    <Badge tone={actionTone(l.action)}>
                      <span className="font-mono">{l.action}</span>
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">{l.company?.name ?? "-"}</td>
                  <td className="px-4 py-3 text-slate-600">{l.user?.email ?? "-"}</td>
                  <td className="max-w-sm truncate px-6 py-3 font-mono text-xs text-slate-500" title={l.meta ? JSON.stringify(l.meta) : ""}>
                    {l.meta ? JSON.stringify(l.meta) : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
