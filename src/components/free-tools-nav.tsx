import Link from "next/link";

const LINKS = [
  { href: "/tools", label: "All tools" },
  { href: "/tools/check", label: "Check a barcode" },
  { href: "/tools/generate", label: "Make barcodes" },
  { href: "/tools/qr", label: "Make a QR code" },
  { href: "/tools/sheet", label: "CSV barcode sheet" },
] as const;

export function FreeToolsNav() {
  return (
    <nav aria-label="Free tools" className="flex flex-wrap gap-2">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
