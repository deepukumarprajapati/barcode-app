import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { hashToken, isPast } from "@/lib/tokens";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Set a new password", robots: { index: false } };

export default async function ResetPasswordPage({ params }: PageProps<"/reset-password/[token]">) {
  const { token } = await params;
  const record = await db.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  const valid = record && !record.usedAt && !isPast(record.expiresAt);

  if (!valid) {
    return (
      <>
        <h1 className="text-xl font-semibold text-slate-900">This reset link has expired</h1>
        <p className="mt-2 text-sm text-slate-600">
          Reset links work once and expire after 30 minutes.{" "}
          <Link href="/forgot-password" className="font-medium text-indigo-600 hover:text-indigo-500">
            Request a new link
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Set a new password</h1>
      <p className="mt-1 text-sm text-slate-500">You will be asked to log in with the new password.</p>
      <ResetForm token={token} />
    </>
  );
}
