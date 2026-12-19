import { Suspense, type ReactNode } from "react";
import { LogOut } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { AppNav, MobileNav, type NavItem } from "./app-nav";
import { Logo } from "./logo";
import { Badge } from "./ui";

export function Shell({
  nav,
  home,
  header,
  children,
  footer,
}: {
  nav: NavItem[];
  home: string;
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-slate-950 lg:flex">
        <div className="px-6 py-6">
          <Logo href={home} variant="light" />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-6">
          <AppNav items={nav} home={home} />
        </div>
        {footer && <div className="border-t border-white/10 p-4">{footer}</div>}
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-md sm:px-6">
          <MobileNav items={nav} home={home} />
          <div className="flex min-w-0 flex-1 items-center">
            <Suspense fallback={<span className="h-5 w-40 animate-pulse rounded bg-slate-100" />}>{header}</Suspense>
          </div>
          <form action={logout}>
            <button
              className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              title="Log out"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </form>
        </header>
        <main className="flex-1 px-4 py-8 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <Suspense fallback={<p className="text-sm text-slate-400">Loading...</p>}>{children}</Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function ShellHeader({
  title,
  userName,
  subtitle,
  badge,
}: {
  title: string;
  userName: string;
  subtitle?: string;
  badge?: { label: string; tone: "slate" | "green" | "amber" | "indigo" | "red" };
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-3 pr-2">
      <div className="flex min-w-0 items-center gap-2">
        <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
        {badge && (
          <span className="hidden sm:inline-flex">
            <Badge tone={badge.tone}>{badge.label}</Badge>
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium leading-tight text-slate-800">{userName}</p>
          {subtitle && <p className="text-xs leading-tight text-slate-500">{subtitle}</p>}
        </div>
        <span
          className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-semibold text-white ring-2 ring-white"
          aria-hidden
        >
          {initials(userName) || "?"}
        </span>
      </div>
    </div>
  );
}
