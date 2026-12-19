import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { db } from "@/lib/db";
import { hashToken, isPast } from "@/lib/tokens";
import { AcceptForm } from "./accept-form";

export const metadata: Metadata = { title: "Join your team", robots: { index: false } };

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const invite = await db.invite.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { company: { select: { name: true } } },
  });
  const valid = invite && !invite.acceptedAt && !isPast(invite.expiresAt);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        {valid ? (
          <>
            <h1 className="text-xl font-semibold text-slate-900">Join {invite.company.name}</h1>
            <p className="mt-1 text-sm text-slate-500">
              Create your account as <span className="font-medium text-slate-700">{invite.email}</span>.
            </p>
            <AcceptForm token={token} />
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-slate-900">This invite link is not valid</h1>
            <p className="mt-2 text-sm text-slate-600">
              It may have expired, already been used, or been revoked. Ask the person who invited you to send a new
              link, or{" "}
              <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
                log in
              </Link>
              {" "}if you already have an account.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
