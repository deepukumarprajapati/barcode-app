import type { NavItem } from "@/components/app-nav";
import { Shell, ShellHeader } from "@/components/shell";
import { requireAdmin } from "@/lib/dal";

const NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "dashboard" },
  { href: "/admin/audit", label: "Audit log", icon: "audit", section: "Monitoring" },
  { href: "/summary", label: "Public lookup", icon: "lookup", section: "Monitoring", external: true },
];

async function Header() {
  const user = await requireAdmin();
  return (
    <ShellHeader
      title="Platform admin"
      userName={user.name}
      subtitle="Administrator"
      badge={{ label: "Admin", tone: "red" }}
    />
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Shell nav={NAV} home="/admin" header={<Header />}>
      {children}
    </Shell>
  );
}
