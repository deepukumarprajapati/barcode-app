import Link from "next/link";
import { FreeToolsNav } from "@/components/free-tools-nav";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui";

export default function ToolsLayout({ children }: LayoutProps<"/tools">) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f6f7fb]">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-200/60 via-violet-200/50 to-sky-200/60 blur-3xl" />

      <header className="relative mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <Link href="/summary" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-slate-900">
            Verify a product
          </Link>
          <Link href="/" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-slate-900">
            For brands
          </Link>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
        <FreeToolsNav />
        <div className="mt-8">{children}</div>
        <div className="mt-10 flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-slate-900">Need batch, expiry, and a customer scan page?</p>
            <p className="mt-1 text-sm text-slate-600">A LabelForge account adds product records, labels, and public verification.</p>
          </div>
          <Link href="/signup" className={buttonClass("primary", "shrink-0")}>
            Create a free account
          </Link>
        </div>
      </main>
    </div>
  );
}
