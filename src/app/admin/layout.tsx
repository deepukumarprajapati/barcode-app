import { Suspense } from "react";
import type { NavItem } from "@/components/app-nav";
import { Shell, ShellHeader } from "@/components/shell";
import { requireAdmin } from "@/lib/dal";

const NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "dashboard" },
  { href: "/admin/workspace", label: "Product owner", icon: "settings" },
  { href: "/admin/customers", label: "Customers", icon: "team", section: "Manage" },
  { href: "/admin/enrollment", label: "Plan enrolment", icon: "analytics", section: "Manage" },
  { href: "/admin/pricing", label: "Plans and prices", icon: "billing", section: "Manage" },
  { href: "/admin/offers", label: "Offers", icon: "history", section: "Manage" },
  { href: "/admin/catalog", label: "Product catalog", icon: "products", section: "Manage" },
  { href: "/admin/numbering", label: "Barcode numbers", icon: "barcode", section: "Manage" },
  { href: "/admin/payments", label: "Payments", icon: "billing", section: "Manage" },
  { href: "/admin/reports", label: "Product reports", icon: "analytics", section: "Monitoring" },
  { href: "/admin/audit", label: "Audit log", icon: "audit", section: "Monitoring" },
  { href: "/summary", label: "Public lookup", icon: "lookup", section: "Monitoring", external: true },
];

async function Header() {
  const user = await requireAdmin();
  return (
    <ShellHeader
      title="Product owner"
      userName={user.name}
      subtitle="Platform administrator"
      badge={{ label: "Owner", tone: "red" }}
    />
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <Shell nav={NAV} home="/admin" header={<Header />}>
      {children}
    </Shell>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-400">Loading admin...</div>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
