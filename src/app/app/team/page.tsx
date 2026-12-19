import type { Metadata } from "next";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireCompany } from "@/lib/dal";
import { db } from "@/lib/db";
import { isPast } from "@/lib/tokens";
import { removeMember, revokeInvite } from "./actions";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const { user, companyId } = await requireCompany();
  const isOwner = user.role === "OWNER";

  const [members, invites] = await Promise.all([
    db.user.findMany({
      where: { companyId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, role: true, lastLoginAt: true, createdAt: true },
    }),
    db.invite.findMany({
      where: { companyId, acceptedAt: null },
      orderBy: { createdAt: "desc" },
      select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
    }),
  ]);
  const pendingInvites = invites.filter((i) => !isPast(i.expiresAt));

  return (
    <>
      <PageHeader
        title="Team"
        description={
          isOwner
            ? "Invite your staff. Members can generate labels and manage products; only owners can manage the team and billing."
            : "Members of your company. Only the account owner can change the team."
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-x-auto p-0 lg:col-span-2">
          <h2 className="px-6 pt-6 font-semibold text-slate-900">Members ({members.length})</h2>
          <table className="mt-4 min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Last login</th>
                {isOwner && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {m.name}
                      {m.id === user.id && <span className="ml-2 text-xs text-slate-400">(you)</span>}
                    </p>
                    <p className="text-xs text-slate-500">{m.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={m.role === "OWNER" ? "indigo" : "slate"}>{m.role === "OWNER" ? "Owner" : "Member"}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {m.lastLoginAt ? m.lastLoginAt.toLocaleString("en-IN") : "Never"}
                  </td>
                  {isOwner && (
                    <td className="px-4 py-3 text-right">
                      {m.role === "MEMBER" && (
                        <form action={removeMember}>
                          <input type="hidden" name="id" value={m.id} />
                          <button className="text-xs text-red-600 hover:text-red-500">Remove</button>
                        </form>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <div className="space-y-6">
          {isOwner && (
            <Card>
              <h2 className="font-semibold text-slate-900">Invite someone</h2>
              <p className="mt-1 text-sm text-slate-500">They get a link to set their name and password. The link expires in 7 days.</p>
              <InviteForm />
            </Card>
          )}

          <Card>
            <h2 className="font-semibold text-slate-900">Pending invites</h2>
            {pendingInvites.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No pending invites" description="Invites you send will appear here until they are accepted." />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100 text-sm">
                {pendingInvites.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-800">{i.email}</p>
                      <p className="text-xs text-slate-500">
                        {i.role === "OWNER" ? "Owner" : "Member"} - expires {i.expiresAt.toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    {isOwner && (
                      <form action={revokeInvite}>
                        <input type="hidden" name="id" value={i.id} />
                        <button className="text-xs text-red-600 hover:text-red-500">Revoke</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
