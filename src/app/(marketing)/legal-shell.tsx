import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";

export function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Logo />
          <Link href="/" className="text-sm font-medium text-indigo-600 hover:underline">
            Home
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-semibold text-slate-900">{title}</h1>
        <div className="prose-like mt-6 space-y-4 text-sm leading-relaxed text-slate-700">{children}</div>
      </main>
    </div>
  );
}
