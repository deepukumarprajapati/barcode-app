import { Check, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";

const points = [
  "Automatic GTINs with correct check digits",
  "Every GS1 barcode type, validated before print",
  "Labels with MRP, batch and expiry, plus Zebra ZPL",
  "Customers verify products with one scan",
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grid absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="relative">
          <Logo variant="light" />
        </div>
        <div className="relative">
          <h2 className="max-w-md text-3xl font-bold tracking-tight">GS1 barcodes and compliant labels for Indian brands</h2>
          <ul className="mt-8 space-y-4">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-slate-300">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
                  <Check className="h-3.5 w-3.5" aria-hidden />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-slate-400">
          <ShieldCheck className="h-4 w-4" aria-hidden />
          Your data stays isolated and can be exported or deleted anytime.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center px-4 py-12 sm:px-8">
        <div className="mb-8 lg:hidden">
          <Logo />
        </div>
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-900/5">{children}</div>
      </div>
    </div>
  );
}
