import Link from "next/link";
import { cn } from "./ui";

export function Logo({ href = "/", variant = "dark" }: { href?: string; variant?: "dark" | "light" }) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2.5 font-semibold tracking-tight", variant === "light" ? "text-white" : "text-slate-900")}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/30">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <path d="M3 5h2v14H3zM7 5h1v14H7zM10 5h2v14h-2zM14 5h1v14h-1zM17 5h1v14h-1zM20 5h1v14h-1z" />
        </svg>
      </span>
      LabelForge
    </Link>
  );
}
