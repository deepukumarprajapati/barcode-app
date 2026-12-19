import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, reset } = await searchParams;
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
      <LoginForm next={typeof next === "string" ? next : undefined} />
      <p className="mt-6 text-center text-sm">
        <Link href="/forgot-password" className="font-medium text-indigo-600 hover:text-indigo-500">
          Forgot password?
        </Link>
      </p>
    </>
  );
}
