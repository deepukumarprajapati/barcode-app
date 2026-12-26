import Link from "next/link";
import { Suspense } from "react";
import type { NavItem } from "@/components/app-nav";
import { Shell, ShellHeader } from "@/components/shell";
import { loadPlanFor } from "@/lib/billing/catalog";
import { effectivePlan } from "@/lib/billing/plans";
import { requireCompany } from "@/lib/dal";

const NAV: NavItem[] = [
  { href: "/app", label: "Dashboard", icon: "dashboard" },
  { href: "/app/products", label: "Products", icon: "products", section: "Catalog" },
  { href: "/app/generate", label: "Barcode generator", icon: "barcode", section: "Catalog" },
  { href: "/app/labels", label: "Print labels", icon: "printer", section: "Catalog" },
  { href: "/app/bulk", label: "Bulk import", icon: "import", section: "Catalog" },
  { href: "/app/scanner", label: "Scanner", icon: "scanner", section: "Verify" },
  { href: "/app/scans", label: "Scan analytics", icon: "analytics", section: "Verify" },
  { href: "/app/reports", label: "Product reports", icon: "history", section: "Verify" },
  { href: "/app/history", label: "History", icon: "history", section: "Verify" },
  { href: "/app/team", label: "Team", icon: "team", section: "Account" },
  { href: "/app/billing", label: "Billing", icon: "billing", section: "Account" },
  { href: "/app/settings", label: "Settings", icon: "settings", section: "Account" },
];

async function Header() {
  const { user } = await requireCompany();
  const plan = user.company ? effectivePlan(user.company.plan, user.company.planUntil) : "STARTER";
  const planInfo = user.company ? await loadPlanFor(user.company) : null;
  return (
    <ShellHeader
      title={user.company?.name ?? ""}
      userName={user.name}
      subtitle={user.role === "OWNER" ? "Owner" : "Member"}
      badge={{ label: `${planInfo?.name ?? "Starter"} plan`, tone: plan === "STARTER" ? "slate" : "indigo" }}
    />
  );
}

function SidebarFooter() {
  return (
    <div className="rounded-xl bg-gradient-to-br from-indigo-600/30 to-violet-600/20 p-4 ring-1 ring-white/10">
      <p className="text-sm font-semibold text-white">Public product lookup</p>
      <p className="mt-1 text-xs text-slate-300">Customers can verify your products by barcode.</p>
      <Link href="/summary" target="_blank" className="mt-3 inline-flex text-xs font-semibold text-indigo-300 hover:text-indigo-200">
        Open lookup page &rarr;
      </Link>
    </div>
  );
}

async function AppShell({ children }: { children: React.ReactNode }) {
  await requireCompany();
  return (
    <Shell nav={NAV} home="/app" header={<Header />} footer={<SidebarFooter />}>
      {children}
    </Shell>
  );
}

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <Suspense fallback={<div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-400">Loading...</div>}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}

