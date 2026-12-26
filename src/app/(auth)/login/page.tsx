import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui";
import { getCurrentUser } from "@/lib/dal";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/app");
  const { next, reset, suspended } = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Log in to your account</h1>
      <p className="mt-1 text-sm text-slate-500">
        New here?{" "}
        <Link href="/signup" className="font-medium text-indigo-600 hover:text-indigo-500">
          Create a free account
        </Link>
      </p>
      {reset && (
        <div className="mt-4">
          <Alert kind="success">Your password has been updated. Log in with your new password.</Alert>
        </div>
      )}
      {suspended && (
        <div className="mt-4">
          <Alert kind="error">This account is suspended. Contact support if you need it restored.</Alert>
        </div>
      )}
      <LoginForm next={typeof next === "string" ? next : undefined} />
      <p className="mt-6 text-center text-sm">
        <Link href="/forgot-password" className="font-medium text-indigo-600 hover:text-indigo-500">
          Forgot password?
        </Link>
      </p>
    </>
  );
}
