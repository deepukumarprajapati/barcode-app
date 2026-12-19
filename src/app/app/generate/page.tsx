import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireCompany } from "@/lib/dal";
import { Generator } from "./generator";

export const metadata: Metadata = { title: "Barcode generator" };

export default async function GeneratePage({ searchParams }: PageProps<"/app/generate">) {
  await requireCompany();
  const sp = await searchParams;
  return (
    <>
      <PageHeader
        title="Barcode generator"
        description="Create any barcode with live validation. Download as PNG or SVG, or save it to your history."
      />
      <Generator
        initialSymbology={typeof sp.s === "string" ? sp.s : undefined}
        initialData={typeof sp.d === "string" ? sp.d : undefined}
      />
    </>
  );
}
