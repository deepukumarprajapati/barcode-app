import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { Scanner } from "./scanner";

export const metadata: Metadata = { title: "Scanner" };

export default function ScannerPage() {
  return (
    <>
      <PageHeader
        title="Scanner"
        description="Check products in your store or warehouse. Scan with the camera or type the code. Checks are not counted as consumer scans."
      />
      <Scanner />
    </>
  );
}
